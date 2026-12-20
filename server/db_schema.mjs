// Creates the database tables and brings an older database up to date.
//
// Runs exactly once per start, on its own short-lived connection, awaited at
// the top level of server/paths.mjs, so it finishes before app.mjs, utils.js
// and post_creator.js open their connections (the same reason ensureWalMode
// runs there, see server/db_setup.mjs).
//
// Versions are kept in SQLite's PRAGMA user_version:
//   0  the schema as it was until 0.0.10 (posts, comments, users)
//   1  content languages: posts.languageCode uses 'en' / 'pt-PT' instead of
//      'EN' / 'PT', and a settings table holds the teacher's visible languages
//      (see multi-language-design.md)
//
// To add a migration: append a function to MIGRATIONS. Each one runs inside a
// transaction and must not depend on anything later in the list. Before the
// first migration runs on a database that already has posts, a copy is saved
// next to it as nexyDB.sqlite.bak-v<old version>.
import fs from 'fs';
import sqlite3 from 'sqlite3';
import { LANGUAGE_CODES, SETTINGS_KEY, cleanLanguageList, setCachedContentLanguages } from './languages.mjs';

// Must match DELETED_USER_ID in server/app.mjs.
const DELETED_USER_ID = 'deleted_user';
const BUSY_TIMEOUT_MS = 5000;

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, (err) => (err ? reject(err) : resolve()));
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

// The version 0 tables. CREATE TABLE IF NOT EXISTS, so this is a no-op on any
// database that already has them; on an empty one it builds version 0 and the
// migrations then take it to the current version like any other.
async function createBaseTables(db) {
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      postText TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      countryCode TEXT,
      languageCode TEXT,
      sourceType TEXT
    )`
  );
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS comments (
      commentId INTEGER PRIMARY KEY AUTOINCREMENT,
      postId TEXT NOT NULL,
      userId TEXT NOT NULL,
      commentText TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      sourceType TEXT,
      FOREIGN KEY (postId) REFERENCES posts(id)
    )`
  );
  await run(db, 'CREATE INDEX IF NOT EXISTS idx_comments_postId ON comments(postId)');
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS users (
      userId TEXT PRIMARY KEY,
      fullName TEXT NOT NULL,
      profilePictureName TEXT,
      description TEXT,
      countryRegion TEXT
    )`
  );
  // Reserved placeholder author: posts/comments from a deleted bot are
  // reassigned here (see DELETE /bots/:userId in app.mjs) instead of being left
  // pointing at a userId that no longer exists in this table.
  await run(
    db,
    `INSERT OR IGNORE INTO users (userId, fullName, profilePictureName, description, countryRegion)
     VALUES (?, 'Deleted User', NULL, 'This account has been deleted.', NULL)`,
    [DELETED_USER_ID]
  );
}

const MIGRATIONS = [
  // 0 -> 1: content languages.
  async function contentLanguages(db) {
    await run(db, "UPDATE posts SET languageCode = 'en' WHERE languageCode IS NULL OR UPPER(languageCode) = 'EN'");
    await run(db, "UPDATE posts SET languageCode = 'pt-PT' WHERE UPPER(languageCode) IN ('PT', 'PT-PT')");
    await run(db, 'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');

    // Every language that already has posts stays visible, so nothing
    // disappears for a class that updates. Most posts first: that language
    // becomes the main one. A database with no posts shows every language.
    const rows = await all(
      db,
      'SELECT languageCode, COUNT(*) AS n FROM posts GROUP BY languageCode ORDER BY n DESC, languageCode'
    );
    let enabled = cleanLanguageList(rows.map((r) => r.languageCode));
    if (enabled.length === 0) enabled = [...LANGUAGE_CODES];
    await run(db, 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [SETTINGS_KEY, JSON.stringify(enabled)]);
  },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

async function backUpBeforeMigrating(db, dbPath, fromVersion) {
  const row = await get(db, 'SELECT COUNT(*) AS n FROM posts');
  if (!row || row.n === 0) return;
  const backupPath = `${dbPath}.bak-v${fromVersion}`;
  if (fs.existsSync(backupPath)) return;
  // VACUUM INTO writes a consistent copy even with the database in WAL mode,
  // which a plain file copy would not guarantee.
  await run(db, 'VACUUM INTO ?', [backupPath]);
  console.log(`[db:schema] Saved a copy of the database before updating it: ${backupPath}`);
}

async function loadContentLanguages(db) {
  const row = await get(db, 'SELECT value FROM settings WHERE key = ?', [SETTINGS_KEY]);
  let saved = [];
  try {
    saved = row ? JSON.parse(row.value) : [];
  } catch {
    console.warn('[db:schema] The saved content languages could not be read; showing every language.');
  }
  setCachedContentLanguages(saved);
}

// Rejects if the database can't be opened or a migration fails. A failed
// migration is rolled back, leaving the database exactly as it was, and the
// server does not start: running new code on an old schema would show an
// empty feed (the language filter would match no post).
export function ensureSchema(dbPath) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, async (openErr) => {
      if (openErr) return reject(openErr);
      try {
        await run(db, `PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
        await createBaseTables(db);
        const { user_version: version } = await get(db, 'PRAGMA user_version');

        if (version < SCHEMA_VERSION) {
          await backUpBeforeMigrating(db, dbPath, version);
          for (let next = version; next < SCHEMA_VERSION; next += 1) {
            await run(db, 'BEGIN IMMEDIATE');
            try {
              await MIGRATIONS[next](db);
              await run(db, `PRAGMA user_version = ${next + 1}`);
              await run(db, 'COMMIT');
            } catch (err) {
              await run(db, 'ROLLBACK').catch(() => {});
              throw new Error(`Updating the database to version ${next + 1} failed: ${err.message}`, { cause: err });
            }
            console.log(`[db:schema] Database updated to version ${next + 1}.`);
          }
        } else if (version > SCHEMA_VERSION) {
          console.warn(
            `[db:schema] The database is version ${version}, newer than this Nexy understands (${SCHEMA_VERSION}).`
          );
        }

        await loadContentLanguages(db);
        db.close(() => resolve());
      } catch (err) {
        db.close(() => reject(err));
      }
    });
  });
}
