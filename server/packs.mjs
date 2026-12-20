// Sample content packs: reading, adding, topping up and removing them.
// See multi-language-design.md, section 6.
//
// A pack is a folder built by scripts/build-packs.mjs:
//   manifest.json  { formatVersion, packId, language, version, title, ... }
//   users.json     bots that wrote or commented on the pack's posts
//   posts.json     the pack's posts, all in the pack's language
//   comments.json  their comments, oldest first
//   uploads/       post images, profile pictures and their thumbnails, in the
//                  same layout as the data folder's uploads/
//
// Packs are imported, not copied: posts and users keep their ids (INSERT OR
// IGNORE, so importing twice adds nothing), while comments get new ids from
// SQLite, so they can never collide with comments the class wrote. Every
// sample post is marked with its packId; anything the class makes has none,
// which is what lets a pack be removed without touching the class's work.
//
// Sample posts the teacher deletes are remembered (removed_pack_posts, filled
// by DELETE /posts/:id). Topping up a pack, which the desktop app does at
// every launch so a newer app version can bring new sample posts, adds only
// posts that are missing and were not deleted. Adding a pack explicitly from
// Settings brings the deleted ones back too.
//
// Each function opens its own connection, so it can run before the server
// starts (first launch, top-up) or while it runs (Settings), and it imports
// nothing from server/paths.mjs: callers pass every path.
import fs from 'fs';
import path from 'path';
import { normalizeLanguage, SETTINGS_KEY, cleanLanguageList } from './languages.mjs';
import { openDb, closeDb, run, get, all, inTransaction } from './sqlite_promise.mjs';

export const PACK_FORMAT_VERSION = 1;
// Never part of a pack: created by the schema itself (see db_schema.mjs).
const DELETED_USER_ID = 'deleted_user';

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Reads and checks a pack folder. Throws with a clear message if anything is
// missing or doesn't match what this version of Nexy understands.
export function readPack(packDir) {
  const manifestPath = path.join(packDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error(`Not a content pack (no manifest.json): ${packDir}`);
  const manifest = readJson(manifestPath);
  if (manifest.formatVersion !== PACK_FORMAT_VERSION) {
    throw new Error(
      `Pack ${manifest.packId} uses format ${manifest.formatVersion}; this Nexy reads format ${PACK_FORMAT_VERSION}.`
    );
  }
  if (typeof manifest.packId !== 'string' || !/^[A-Za-z0-9-]+$/.test(manifest.packId)) {
    throw new Error(`Pack in ${packDir} has an invalid packId.`);
  }
  if (normalizeLanguage(manifest.language) !== manifest.language) {
    throw new Error(`Pack ${manifest.packId} is in an unknown language: ${manifest.language}`);
  }
  const files = {};
  for (const name of ['users', 'posts', 'comments']) {
    const file = path.join(packDir, `${name}.json`);
    if (!fs.existsSync(file)) throw new Error(`Pack ${manifest.packId} is missing ${name}.json.`);
    files[name] = readJson(file);
    if (!Array.isArray(files[name])) throw new Error(`Pack ${manifest.packId}: ${name}.json must be a list.`);
  }
  return { dir: packDir, manifest, ...files };
}

// Every valid pack folder directly under packsRoot, sorted by packId. A broken
// pack is logged and skipped rather than stopping the others.
export function listBundledPacks(packsRoot) {
  if (!packsRoot || !fs.existsSync(packsRoot)) return [];
  const packs = [];
  for (const entry of fs.readdirSync(packsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    try {
      packs.push(readPack(path.join(packsRoot, entry.name)));
    } catch (err) {
      console.warn(`[packs] Skipping ${entry.name}: ${err.message}`);
    }
  }
  return packs.sort((a, b) => a.manifest.packId.localeCompare(b.manifest.packId));
}

export async function getInstalledPacks(dbPath) {
  const db = await openDb(dbPath);
  try {
    return await all(db, 'SELECT packId, language, version, installedAt FROM installed_packs ORDER BY packId');
  } finally {
    await closeDb(db);
  }
}

// Post counts per pack, for Settings: { 'en-core': 53, ... }.
export async function countPackPosts(dbPath) {
  const db = await openDb(dbPath);
  try {
    const rows = await all(db, 'SELECT packId, COUNT(*) AS n FROM posts WHERE packId IS NOT NULL GROUP BY packId');
    return Object.fromEntries(rows.map((r) => [r.packId, r.n]));
  } finally {
    await closeDb(db);
  }
}

// The image files a post or user needs, relative to uploads/.
function postImages(postId) {
  return [`post_images/${postId}.png`, `thumbnails/post_images/${postId}-thumbnail.png`];
}

function userImages(user) {
  if (!user.profilePictureName) return [];
  return [`profile_pictures/${user.profilePictureName}`, `thumbnails/profile_pictures/${user.userId}-thumbnail.png`];
}

// Copies files the data folder doesn't have yet. An existing file is never
// overwritten: images are named after their post or user and never change.
async function copyImages(packDir, uploadsDir, relativePaths) {
  let copied = 0;
  for (const rel of relativePaths) {
    const src = path.join(packDir, 'uploads', rel);
    const dest = path.join(uploadsDir, rel);
    if (!fs.existsSync(src) || fs.existsSync(dest)) continue;
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    // Write-then-rename: an interrupted copy never leaves half an image.
    await fs.promises.copyFile(src, `${dest}.partial`);
    await fs.promises.rename(`${dest}.partial`, dest);
    copied += 1;
  }
  return copied;
}

function placeholders(list) {
  return list.map(() => '?').join(', ');
}

// SQLite allows a limited number of ? per statement; packs are small, but
// chunking keeps this safe for any size.
async function existingIds(db, table, column, ids) {
  const found = new Set();
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const rows = await all(
      db,
      `SELECT ${column} AS id FROM ${table} WHERE ${column} IN (${placeholders(chunk)})`,
      chunk
    );
    for (const row of rows) found.add(row.id);
  }
  return found;
}

// Adds a pack, or the posts of it the database is missing.
//
//   restoreRemoved: false (top-up at launch): skip sample posts the teacher
//                   deleted, and only add the bots the new posts need, so a
//                   bot the teacher deleted doesn't come back on its own.
//   restoreRemoved: true  (the teacher adds the pack in Settings): add every
//                   missing post and bot, and forget the deletions.
//
// Images are copied first: if the database step then fails, the extra files
// are harmless, while the reverse would leave posts with no picture.
// Resolves with { packId, language, postsAdded, commentsAdded, usersAdded }.
export async function importPack(dbPath, packDir, uploadsDir, { restoreRemoved = false } = {}) {
  const pack = readPack(packDir);
  const { packId, language, version } = pack.manifest;
  const db = await openDb(dbPath);
  try {
    const installed = await get(db, 'SELECT packId FROM installed_packs WHERE packId = ?', [packId]);
    const firstInstall = !installed;

    const present = await existingIds(
      db,
      'posts',
      'id',
      pack.posts.map((p) => p.id)
    );
    const removed = restoreRemoved
      ? new Set()
      : new Set(
          (await all(db, 'SELECT postId FROM removed_pack_posts WHERE packId = ?', [packId])).map((r) => r.postId)
        );
    const postsToAdd = pack.posts.filter((p) => !present.has(p.id) && !removed.has(p.id));
    const addedIds = new Set(postsToAdd.map((p) => p.id));
    const commentsToAdd = pack.comments.filter((c) => addedIds.has(c.postId));

    // Bots: all of them on a first or explicit install; on a top-up only the
    // ones the new posts and comments are by.
    const neededUserIds = new Set([...postsToAdd.map((p) => p.userId), ...commentsToAdd.map((c) => c.userId)]);
    const candidateUsers = pack.users.filter(
      (u) => u.userId !== DELETED_USER_ID && (firstInstall || restoreRemoved || neededUserIds.has(u.userId))
    );
    const presentUsers = await existingIds(
      db,
      'users',
      'userId',
      candidateUsers.map((u) => u.userId)
    );
    const usersToAdd = candidateUsers.filter((u) => !presentUsers.has(u.userId));

    await copyImages(packDir, uploadsDir, [
      ...postsToAdd.flatMap((p) => postImages(p.id)),
      ...usersToAdd.flatMap((u) => userImages(u)),
    ]);

    const counts = await inTransaction(db, async () => {
      let usersAdded = 0;
      for (const u of usersToAdd) {
        const { changes } = await run(
          db,
          `INSERT OR IGNORE INTO users (userId, fullName, profilePictureName, description, countryRegion)
           VALUES (?, ?, ?, ?, ?)`,
          [u.userId, u.fullName, u.profilePictureName ?? null, u.description ?? null, u.countryRegion ?? null]
        );
        usersAdded += changes;
      }
      let postsAdded = 0;
      for (const p of postsToAdd) {
        const { changes } = await run(
          db,
          `INSERT OR IGNORE INTO posts (id, userId, postText, createdAt, countryCode, languageCode, sourceType, packId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [p.id, p.userId, p.postText, p.createdAt, p.countryCode ?? null, language, p.sourceType ?? null, packId]
        );
        postsAdded += changes;
      }
      let commentsAdded = 0;
      for (const c of commentsToAdd) {
        await run(
          db,
          'INSERT INTO comments (postId, userId, commentText, createdAt, sourceType) VALUES (?, ?, ?, ?, ?)',
          [c.postId, c.userId, c.commentText, c.createdAt, c.sourceType ?? null]
        );
        commentsAdded += 1;
      }
      if (restoreRemoved) await run(db, 'DELETE FROM removed_pack_posts WHERE packId = ?', [packId]);
      await run(
        db,
        `INSERT INTO installed_packs (packId, language, version, installedAt) VALUES (?, ?, ?, ?)
         ON CONFLICT(packId) DO UPDATE SET version = excluded.version, language = excluded.language`,
        [packId, language, version, new Date().toISOString()]
      );
      return { postsAdded, commentsAdded, usersAdded };
    });
    return { packId, language, ...counts };
  } finally {
    await closeDb(db);
  }
}

// Removes a pack: its posts with all their comments (students' comments on
// them included), and then its bots that nothing uses any more. A bot that
// wrote or commented on anything else, or that another installed pack also
// lists, is kept. Anything the class made is never touched.
//
// otherPackDirs: the folders of the other bundled packs, to know which bots
// they list. Resolves with { packId, postsRemoved, commentsRemoved, usersRemoved }.
export async function removePack(dbPath, packDir, uploadsDir, otherPackDirs = []) {
  const pack = readPack(packDir);
  const { packId } = pack.manifest;
  const db = await openDb(dbPath);
  const filesToDelete = [];
  try {
    const installedOthers = new Set(
      (await all(db, 'SELECT packId FROM installed_packs WHERE packId != ?', [packId])).map((r) => r.packId)
    );
    const keptByOtherPacks = new Set();
    for (const dir of otherPackDirs) {
      const other = readPack(dir);
      if (installedOthers.has(other.manifest.packId)) other.users.forEach((u) => keptByOtherPacks.add(u.userId));
    }

    const result = await inTransaction(db, async () => {
      const postIds = (await all(db, 'SELECT id FROM posts WHERE packId = ?', [packId])).map((r) => r.id);
      const { changes: commentsRemoved } = await run(
        db,
        'DELETE FROM comments WHERE postId IN (SELECT id FROM posts WHERE packId = ?)',
        [packId]
      );
      const { changes: postsRemoved } = await run(db, 'DELETE FROM posts WHERE packId = ?', [packId]);
      postIds.forEach((id) => filesToDelete.push(...postImages(id)));

      let usersRemoved = 0;
      for (const u of pack.users) {
        if (u.userId === DELETED_USER_ID || keptByOtherPacks.has(u.userId)) continue;
        const used = await get(
          db,
          `SELECT EXISTS (SELECT 1 FROM posts WHERE userId = ?) OR EXISTS (SELECT 1 FROM comments WHERE userId = ?) AS used`,
          [u.userId, u.userId]
        );
        if (used.used) continue;
        const row = await get(db, 'SELECT userId, profilePictureName FROM users WHERE userId = ?', [u.userId]);
        if (!row) continue;
        await run(db, 'DELETE FROM users WHERE userId = ?', [u.userId]);
        filesToDelete.push(...userImages(row));
        usersRemoved += 1;
      }

      await run(db, 'DELETE FROM removed_pack_posts WHERE packId = ?', [packId]);
      await run(db, 'DELETE FROM installed_packs WHERE packId = ?', [packId]);
      return { packId, postsRemoved, commentsRemoved, usersRemoved };
    });

    // Only once the database change is committed.
    for (const rel of filesToDelete) fs.rmSync(path.join(uploadsDir, rel), { force: true });
    return result;
  } finally {
    await closeDb(db);
  }
}

// One-time step for a database made before packs existed (an install seeded
// from the old single demo world): marks its sample posts with the pack they
// belong to, records those packs as installed, and remembers the sample posts
// it no longer has as deleted by the teacher, so a top-up won't bring them
// back. Does nothing once any pack is recorded. Resolves with the packIds adopted.
export async function adoptExistingContent(dbPath, packs) {
  const db = await openDb(dbPath);
  try {
    const anyInstalled = await get(db, 'SELECT 1 AS yes FROM installed_packs LIMIT 1');
    if (anyInstalled) return [];
    const adopted = [];
    await inTransaction(db, async () => {
      const now = new Date().toISOString();
      for (const pack of packs) {
        const { packId, language, version } = pack.manifest;
        const ids = pack.posts.map((p) => p.id);
        const present = await existingIds(db, 'posts', 'id', ids);
        if (present.size === 0) continue;
        for (const id of ids) {
          if (present.has(id)) {
            await run(db, 'UPDATE posts SET packId = ? WHERE id = ? AND packId IS NULL', [packId, id]);
          } else {
            await run(db, 'INSERT OR IGNORE INTO removed_pack_posts (packId, postId, removedAt) VALUES (?, ?, ?)', [
              packId,
              id,
              now,
            ]);
          }
        }
        await run(db, 'INSERT INTO installed_packs (packId, language, version, installedAt) VALUES (?, ?, ?, ?)', [
          packId,
          language,
          version,
          now,
        ]);
        adopted.push(packId);
      }
    });
    return adopted;
  } finally {
    await closeDb(db);
  }
}

// Writes the teacher's visible languages straight into a database file, for a
// database the server isn't using yet (the first launch builds it before the
// server starts). While the server runs, use saveContentLanguages in
// server/languages.mjs instead, which also updates the server's memory.
export async function writeContentLanguages(dbPath, languages) {
  const list = cleanLanguageList(languages);
  if (list.length === 0) throw new Error('At least one language must be enabled.');
  const db = await openDb(dbPath);
  try {
    await run(
      db,
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [SETTINGS_KEY, JSON.stringify(list)]
    );
  } finally {
    await closeDb(db);
  }
}
