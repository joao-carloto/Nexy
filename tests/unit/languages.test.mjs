// Content language helpers (server/languages.mjs) and the database update at
// startup (server/db_schema.mjs), on throwaway databases: no server needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import {
  cleanLanguageList,
  getContentLanguages,
  languageForUiLocale,
  languageInstruction,
  normalizeLanguage,
  resolveGenerationLanguage,
  setCachedContentLanguages,
} from '../../server/languages.mjs';
import { ensureSchema, SCHEMA_VERSION } from '../../server/db_schema.mjs';

test('old codes, UI locales and any letter case map to the content language codes', () => {
  for (const code of ['en', 'EN', 'en-US', ' en ']) assert.equal(normalizeLanguage(code), 'en');
  for (const code of ['pt', 'PT', 'pt-PT', 'pt-pt']) assert.equal(normalizeLanguage(code), 'pt-PT');
  for (const code of ['pt-BR', 'es', '', null, undefined, 42]) assert.equal(normalizeLanguage(code), null);
  assert.equal(languageForUiLocale('pt'), 'pt-PT');
  assert.equal(languageForUiLocale('fr'), 'en');
});

test('Portuguese prompts ask for European Portuguese, anything unknown for English', () => {
  assert.match(languageInstruction('pt-PT'), /European Portuguese/);
  assert.match(languageInstruction('pt'), /European Portuguese/);
  assert.match(languageInstruction('en'), /English/);
  assert.match(languageInstruction('xx'), /English/);
});

test('language lists keep known codes only, once each, in order', () => {
  assert.deepEqual(cleanLanguageList(['PT', 'xx', 'en', 'pt-PT']), ['pt-PT', 'en']);
  assert.deepEqual(cleanLanguageList('en'), []);
});

test('new content uses the wanted language if enabled, else the first enabled one', () => {
  setCachedContentLanguages(['pt-PT']);
  assert.equal(resolveGenerationLanguage('en'), 'pt-PT');
  assert.equal(resolveGenerationLanguage('pt'), 'pt-PT');
  setCachedContentLanguages(['en', 'pt-PT']);
  assert.equal(resolveGenerationLanguage('pt'), 'pt-PT');
  assert.equal(resolveGenerationLanguage('es'), 'en');
  // An empty or broken saved value never leaves the class with no language.
  setCachedContentLanguages([]);
  assert.deepEqual(getContentLanguages(), ['en', 'pt-PT']);
});

// --- Database update ---

function tempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexy-schema-test-'));
  return { dir, file: path.join(dir, 'nexyDB.sqlite') };
}

function exec(file, statements) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, () =>
      db.exec(statements, (err) => db.close(() => (err ? reject(err) : resolve())))
    );
  });
}

function query(file, sql) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, sqlite3.OPEN_READONLY, () =>
      db.all(sql, (err, rows) => db.close(() => (err ? reject(err) : resolve(rows))))
    );
  });
}

test('an empty database gets every table, the current version, every language enabled, and no backup', async () => {
  const { dir, file } = tempDb();
  try {
    await ensureSchema(file);
    const [{ user_version: version }] = await query(file, 'PRAGMA user_version');
    assert.equal(version, SCHEMA_VERSION);
    const tables = (await query(file, "SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name);
    for (const name of ['posts', 'comments', 'users', 'settings']) assert.ok(tables.includes(name), name);
    const [setting] = await query(file, "SELECT value FROM settings WHERE key = 'contentLanguages'");
    assert.deepEqual(JSON.parse(setting.value), ['en', 'pt-PT']);
    assert.ok(!fs.existsSync(`${file}.bak-v0`));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a version 0 database is updated: codes converted, main language = most posts, backup kept', async () => {
  const { dir, file } = tempDb();
  try {
    await exec(
      file,
      `CREATE TABLE posts (id TEXT PRIMARY KEY, userId TEXT NOT NULL, postText TEXT NOT NULL, createdAt TEXT NOT NULL,
                           countryCode TEXT, languageCode TEXT, sourceType TEXT);
       INSERT INTO posts VALUES ('a', 'u', 'olá', '2026-01-01', 'PT', 'PT', 'bot');
       INSERT INTO posts VALUES ('b', 'u', 'olá', '2026-01-02', 'US', 'PT', 'bot');
       INSERT INTO posts VALUES ('c', 'u', 'hi', '2026-01-03', 'US', 'EN', 'bot');
       INSERT INTO posts VALUES ('d', 'u', 'hi', '2026-01-04', NULL, NULL, 'human');`
    );
    await ensureSchema(file);

    const rows = await query(file, 'SELECT id, languageCode, countryCode FROM posts ORDER BY id');
    assert.deepEqual(
      rows.map((r) => r.languageCode),
      ['pt-PT', 'pt-PT', 'en', 'en']
    );
    // Existing country codes are left alone.
    assert.equal(rows[0].countryCode, 'PT');
    const [setting] = await query(file, "SELECT value FROM settings WHERE key = 'contentLanguages'");
    // Two posts each: ties go by code, so 'en' first.
    assert.deepEqual(JSON.parse(setting.value), ['en', 'pt-PT']);
    assert.deepEqual(getContentLanguages(), ['en', 'pt-PT']);

    assert.ok(fs.existsSync(`${file}.bak-v0`));
    const backup = await query(`${file}.bak-v0`, 'SELECT languageCode FROM posts ORDER BY id');
    assert.deepEqual(
      backup.map((r) => r.languageCode),
      ['PT', 'PT', 'EN', null]
    );

    // Running it again changes nothing.
    await ensureSchema(file);
    const [{ user_version: version }] = await query(file, 'PRAGMA user_version');
    assert.equal(version, SCHEMA_VERSION);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a database with only Portuguese posts starts with only Portuguese enabled', async () => {
  const { dir, file } = tempDb();
  try {
    await exec(
      file,
      `CREATE TABLE posts (id TEXT PRIMARY KEY, userId TEXT NOT NULL, postText TEXT NOT NULL, createdAt TEXT NOT NULL,
                           countryCode TEXT, languageCode TEXT, sourceType TEXT);
       INSERT INTO posts VALUES ('a', 'u', 'olá', '2026-01-01', NULL, 'PT', 'bot');`
    );
    await ensureSchema(file);
    assert.deepEqual(getContentLanguages(), ['pt-PT']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a failed update is rolled back and stops startup', async () => {
  const { dir, file } = tempDb();
  try {
    // A trigger makes the update's last step (saving the setting) fail, after
    // the language codes have already been changed.
    await exec(
      file,
      `CREATE TABLE posts (id TEXT PRIMARY KEY, userId TEXT NOT NULL, postText TEXT NOT NULL, createdAt TEXT NOT NULL,
                           countryCode TEXT, languageCode TEXT, sourceType TEXT);
       INSERT INTO posts VALUES ('a', 'u', 'hi', '2026-01-01', NULL, 'EN', 'bot');
       CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
       CREATE TRIGGER refuse_settings BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT, 'refused'); END;`
    );
    await assert.rejects(ensureSchema(file), /version 1 failed/);
    const [{ user_version: version }] = await query(file, 'PRAGMA user_version');
    assert.equal(version, 0);
    const [row] = await query(file, 'SELECT languageCode FROM posts');
    assert.equal(row.languageCode, 'EN', 'the code change must be rolled back too');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
