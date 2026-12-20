// Sample content packs (server/packs.mjs) and first-launch seeding
// (electron/seed.cjs), on throwaway databases and small hand-made packs: no
// server needed. The images are a few bytes each; only their copying matters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import sqlite3 from 'sqlite3';
import { ensureSchema } from '../../server/db_schema.mjs';
import {
  adoptExistingContent,
  getInstalledPacks,
  importPack,
  readPack,
  removePack,
  listBundledPacks,
} from '../../server/packs.mjs';

const require = createRequire(import.meta.url);
const { runSeedIfNeeded } = require('../../electron/seed.cjs');

// --- Helpers ---

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'nexy-packs-test-'));
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// Writes a pack folder. posts: [{ id, userId }], comments: [{ postId, userId }],
// users: [userId]. Every post and user gets its image files.
function makePack(root, { packId, language, posts, comments = [], users }) {
  const dir = path.join(root, packId);
  const json = (name, value) => writeFile(path.join(dir, `${name}.json`), JSON.stringify(value));
  json('manifest', { formatVersion: 1, packId, language, version: 1, title: { en: packId, pt: packId } });
  json(
    'posts',
    posts.map((p, i) => ({
      id: p.id,
      userId: p.userId,
      postText: `Post ${p.id}`,
      createdAt: `2026-01-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`,
      countryCode: null,
      sourceType: 'bot',
    }))
  );
  json(
    'comments',
    comments.map((c, i) => ({
      postId: c.postId,
      userId: c.userId,
      commentText: `Comment ${i} on ${c.postId}`,
      createdAt: `2026-02-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`,
      sourceType: 'bot',
    }))
  );
  json(
    'users',
    users.map((userId) => ({
      userId,
      fullName: `Bot ${userId}`,
      profilePictureName: `${userId}.png`,
      description: null,
      countryRegion: null,
    }))
  );
  for (const p of posts) {
    writeFile(path.join(dir, 'uploads', 'post_images', `${p.id}.png`), 'img');
    writeFile(path.join(dir, 'uploads', 'thumbnails', 'post_images', `${p.id}-thumbnail.png`), 'thumb');
  }
  for (const u of users) {
    writeFile(path.join(dir, 'uploads', 'profile_pictures', `${u}.png`), 'pic');
    writeFile(path.join(dir, 'uploads', 'thumbnails', 'profile_pictures', `${u}-thumbnail.png`), 'pic-thumb');
  }
  return dir;
}

// Two packs sharing the bot "shared": an English one and a Portuguese one.
function makeTwoPacks(root) {
  const en = makePack(root, {
    packId: 'en-test',
    language: 'en',
    posts: [
      { id: 'enPost1', userId: 'enBot' },
      { id: 'enPost2', userId: 'shared' },
    ],
    comments: [
      { postId: 'enPost1', userId: 'shared' },
      { postId: 'enPost2', userId: 'enBot' },
    ],
    users: ['enBot', 'shared', 'idleBot'],
  });
  const pt = makePack(root, {
    packId: 'pt-test',
    language: 'pt-PT',
    posts: [{ id: 'ptPost1', userId: 'ptBot' }],
    comments: [{ postId: 'ptPost1', userId: 'shared' }],
    users: ['ptBot', 'shared'],
  });
  return { en, pt };
}

function query(file, sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, sqlite3.OPEN_READONLY, () =>
      db.all(sql, params, (err, rows) => db.close(() => (err ? reject(err) : resolve(rows))))
    );
  });
}

function exec(file, sql) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, () => db.exec(sql, (err) => db.close(() => (err ? reject(err) : resolve()))));
  });
}

const ids = async (file, sql) => (await query(file, sql)).map((r) => Object.values(r)[0]);

async function freshDb(root) {
  const file = path.join(root, 'data', 'nexyDB.sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await ensureSchema(file);
  return { file, uploads: path.join(root, 'data', 'uploads') };
}

async function withTemp(fn) {
  const root = tempDir();
  try {
    await fn(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

// --- Reading packs ---

test('a pack in an unknown language or format is refused', async () => {
  await withTemp(async (root) => {
    const dir = makePack(root, { packId: 'xx', language: 'es', posts: [], users: [] });
    assert.throws(() => readPack(dir), /unknown language/);
    writeFile(
      path.join(dir, 'manifest.json'),
      JSON.stringify({ formatVersion: 99, packId: 'xx', language: 'en', version: 1 })
    );
    assert.throws(() => readPack(dir), /format 99/);
    // listBundledPacks skips it instead of failing.
    assert.deepEqual(listBundledPacks(root), []);
  });
});

// --- Importing ---

test('importing a pack adds its posts, comments, bots and images, marked with the pack', async () => {
  await withTemp(async (root) => {
    const { en } = makeTwoPacks(path.join(root, 'packs'));
    const { file, uploads } = await freshDb(root);

    const result = await importPack(file, en, uploads);
    assert.deepEqual(
      { posts: result.postsAdded, comments: result.commentsAdded, users: result.usersAdded },
      { posts: 2, comments: 2, users: 3 }
    );
    const posts = await query(file, 'SELECT id, packId, languageCode FROM posts ORDER BY id');
    assert.deepEqual(posts, [
      { id: 'enPost1', packId: 'en-test', languageCode: 'en' },
      { id: 'enPost2', packId: 'en-test', languageCode: 'en' },
    ]);
    assert.ok(fs.existsSync(path.join(uploads, 'post_images', 'enPost1.png')));
    assert.ok(fs.existsSync(path.join(uploads, 'thumbnails', 'profile_pictures', 'idleBot-thumbnail.png')));
    assert.deepEqual(await ids(file, 'SELECT packId FROM installed_packs'), ['en-test']);
  });
});

test('importing the same pack again adds nothing', async () => {
  await withTemp(async (root) => {
    const { en } = makeTwoPacks(path.join(root, 'packs'));
    const { file, uploads } = await freshDb(root);
    await importPack(file, en, uploads);
    const again = await importPack(file, en, uploads);
    assert.deepEqual([again.postsAdded, again.commentsAdded, again.usersAdded], [0, 0, 0]);
    assert.equal((await query(file, 'SELECT COUNT(*) AS n FROM comments'))[0].n, 2);
  });
});

test("a pack's comments get new ids and never collide with comments the class wrote", async () => {
  await withTemp(async (root) => {
    const { en, pt } = makeTwoPacks(path.join(root, 'packs'));
    const { file, uploads } = await freshDb(root);
    await importPack(file, en, uploads);
    // A student comments on a sample post, then the Portuguese pack is added.
    await exec(
      file,
      "INSERT INTO comments (postId, userId, commentText, createdAt, sourceType) VALUES ('enPost1', 'student', 'mine', '2026-03-01', 'human')"
    );
    await importPack(file, pt, uploads);
    const comments = await query(file, 'SELECT commentId, commentText FROM comments ORDER BY commentId');
    assert.equal(comments.length, 4);
    assert.equal(new Set(comments.map((c) => c.commentId)).size, 4);
    assert.ok(comments.some((c) => c.commentText === 'mine'));
  });
});

test('a top-up adds new sample posts but not the ones the teacher deleted; adding the pack again brings them back', async () => {
  await withTemp(async (root) => {
    const packsRoot = path.join(root, 'packs');
    const { en } = makeTwoPacks(packsRoot);
    const { file, uploads } = await freshDb(root);
    await importPack(file, en, uploads);

    // The teacher deletes enPost1, as DELETE /posts/:id does.
    await exec(
      file,
      `INSERT INTO removed_pack_posts (packId, postId, removedAt) VALUES ('en-test', 'enPost1', '2026-03-01');
       DELETE FROM comments WHERE postId = 'enPost1';
       DELETE FROM posts WHERE id = 'enPost1';`
    );
    // A newer app version ships the pack with one more post.
    makePack(packsRoot, {
      packId: 'en-test',
      language: 'en',
      posts: [
        { id: 'enPost1', userId: 'enBot' },
        { id: 'enPost2', userId: 'shared' },
        { id: 'enPost3', userId: 'newBot' },
      ],
      comments: [{ postId: 'enPost3', userId: 'enBot' }],
      users: ['enBot', 'shared', 'idleBot', 'newBot'],
    });

    const topUp = await importPack(file, en, uploads);
    assert.equal(topUp.postsAdded, 1);
    assert.deepEqual(await ids(file, 'SELECT id FROM posts ORDER BY id'), ['enPost2', 'enPost3']);
    assert.ok((await ids(file, 'SELECT userId FROM users')).includes('newBot'));

    const restore = await importPack(file, en, uploads, { restoreRemoved: true });
    assert.equal(restore.postsAdded, 1);
    assert.deepEqual(await ids(file, 'SELECT id FROM posts ORDER BY id'), ['enPost1', 'enPost2', 'enPost3']);
    assert.deepEqual(await query(file, 'SELECT * FROM removed_pack_posts'), []);
  });
});

test('a top-up does not bring back a bot the teacher deleted, unless a new post needs it', async () => {
  await withTemp(async (root) => {
    const { en } = makeTwoPacks(path.join(root, 'packs'));
    const { file, uploads } = await freshDb(root);
    await importPack(file, en, uploads);
    await exec(file, "DELETE FROM users WHERE userId = 'idleBot'");
    await importPack(file, en, uploads);
    assert.ok(!(await ids(file, 'SELECT userId FROM users')).includes('idleBot'));
  });
});

// --- Removing ---

test("removing a pack deletes its posts and unused bots, and keeps the class's work and shared bots", async () => {
  await withTemp(async (root) => {
    const { en, pt } = makeTwoPacks(path.join(root, 'packs'));
    const { file, uploads } = await freshDb(root);
    await importPack(file, en, uploads);
    await importPack(file, pt, uploads);
    // Class work: a post by the sample bot enBot (bots write class posts too)
    // and a student comment on a sample post.
    await exec(
      file,
      `INSERT INTO posts (id, userId, postText, createdAt, languageCode, sourceType) VALUES ('classPost', 'enBot', 'ours', '2026-04-01', 'en', 'bot');
       INSERT INTO comments (postId, userId, commentText, createdAt, sourceType) VALUES ('enPost1', 'student', 'mine', '2026-04-02', 'human');`
    );

    const result = await removePack(file, en, uploads, [pt]);
    assert.equal(result.postsRemoved, 2);
    assert.deepEqual(await ids(file, 'SELECT id FROM posts ORDER BY id'), ['classPost', 'ptPost1']);
    // The student's comment went with the sample post it was on.
    assert.deepEqual(await ids(file, "SELECT commentText FROM comments WHERE userId = 'student'"), []);

    const users = await ids(file, 'SELECT userId FROM users ORDER BY userId');
    assert.ok(users.includes('enBot'), 'enBot wrote a class post, so it stays');
    assert.ok(users.includes('shared'), 'shared is also in the Portuguese pack, which is still installed');
    assert.ok(!users.includes('idleBot'), 'idleBot is used by nothing, so it goes');
    assert.ok(!fs.existsSync(path.join(uploads, 'profile_pictures', 'idleBot.png')));
    assert.ok(!fs.existsSync(path.join(uploads, 'post_images', 'enPost1.png')));
    assert.ok(fs.existsSync(path.join(uploads, 'post_images', 'ptPost1.png')));
    assert.deepEqual(await ids(file, 'SELECT packId FROM installed_packs'), ['pt-test']);
  });
});

// --- Databases from before packs ---

test('an install from before packs gets its sample posts matched to packs, and missing ones count as deleted', async () => {
  await withTemp(async (root) => {
    const packsRoot = path.join(root, 'packs');
    makeTwoPacks(packsRoot);
    const { file, uploads } = await freshDb(root);
    // As the old single demo world left it: no packIds, one sample post
    // (enPost2) deleted by the teacher, and no Portuguese posts at all.
    await exec(
      file,
      `INSERT INTO posts (id, userId, postText, createdAt, languageCode, sourceType) VALUES ('enPost1', 'enBot', 'x', '2026-01-01', 'en', 'bot');
       INSERT INTO posts (id, userId, postText, createdAt, languageCode, sourceType) VALUES ('classPost', 'enBot', 'y', '2026-01-02', 'en', 'bot');`
    );

    const packs = listBundledPacks(packsRoot);
    assert.deepEqual(await adoptExistingContent(file, packs), ['en-test']);
    assert.deepEqual(await query(file, 'SELECT id, packId FROM posts ORDER BY id'), [
      { id: 'classPost', packId: null },
      { id: 'enPost1', packId: 'en-test' },
    ]);
    assert.deepEqual(await ids(file, 'SELECT postId FROM removed_pack_posts'), ['enPost2']);
    assert.deepEqual(
      (await getInstalledPacks(file)).map((p) => p.packId),
      ['en-test']
    );
    // Only once.
    assert.deepEqual(await adoptExistingContent(file, packs), []);
    // And a top-up then doesn't bring the deleted post back.
    await importPack(file, packs[0].dir, uploads);
    assert.deepEqual(await ids(file, 'SELECT id FROM posts ORDER BY id'), ['classPost', 'enPost1']);
  });
});

// --- First launch (electron/seed.cjs) ---

const noConfigWrite = () => {};

test('the first launch builds the database from the packs chosen in the wizard, main language first', async () => {
  await withTemp(async (root) => {
    const packsRoot = path.join(root, 'packs');
    makeTwoPacks(packsRoot);
    const userData = path.join(root, 'userData');
    const saved = {};
    await runSeedIfNeeded({
      userDataDir: userData,
      config: { installPacks: ['pt-test', 'en-test'], uiLocale: 'pt' },
      updateConfig: (_dir, patch) => Object.assign(saved, patch),
      root: packsRoot,
    });

    const file = path.join(userData, 'data', 'nexyDB.sqlite');
    assert.ok(fs.existsSync(file));
    assert.ok(!fs.existsSync(`${file}.partial`));
    assert.deepEqual(await ids(file, 'SELECT packId FROM installed_packs ORDER BY packId'), ['en-test', 'pt-test']);
    const [setting] = await query(file, "SELECT value FROM settings WHERE key = 'contentLanguages'");
    assert.deepEqual(JSON.parse(setting.value), ['pt-PT', 'en']);
    assert.deepEqual(saved.installedPacksAtSetup, ['pt-test', 'en-test']);
    assert.ok(fs.existsSync(path.join(userData, 'data', 'uploads', 'post_images', 'ptPost1.png')));
  });
});

test('with no choice saved, the first launch installs the UI language pack plus English', async () => {
  await withTemp(async (root) => {
    const packsRoot = path.join(root, 'packs');
    makeTwoPacks(packsRoot);
    makePack(packsRoot, { packId: 'zz-extra', language: 'en', posts: [{ id: 'z1', userId: 'zBot' }], users: ['zBot'] });
    const userData = path.join(root, 'userData');
    await runSeedIfNeeded({
      userDataDir: userData,
      config: { uiLocale: 'pt' },
      updateConfig: noConfigWrite,
      root: packsRoot,
    });
    const file = path.join(userData, 'data', 'nexyDB.sqlite');
    assert.deepEqual(await ids(file, 'SELECT packId FROM installed_packs ORDER BY packId'), [
      'en-test',
      'pt-test',
      'zz-extra',
    ]);
  });
});

test('a later launch updates the database and tops up installed packs only', async () => {
  await withTemp(async (root) => {
    const packsRoot = path.join(root, 'packs');
    makeTwoPacks(packsRoot);
    const userData = path.join(root, 'userData');
    const config = { installPacks: ['en-test'], seedImagesMarked: true };
    await runSeedIfNeeded({ userDataDir: userData, config, updateConfig: noConfigWrite, root: packsRoot });

    makePack(packsRoot, {
      packId: 'en-test',
      language: 'en',
      posts: [
        { id: 'enPost1', userId: 'enBot' },
        { id: 'enPost2', userId: 'shared' },
        { id: 'enPost9', userId: 'enBot' },
      ],
      users: ['enBot', 'shared', 'idleBot'],
    });
    await runSeedIfNeeded({ userDataDir: userData, config, updateConfig: noConfigWrite, root: packsRoot });

    const file = path.join(userData, 'data', 'nexyDB.sqlite');
    assert.deepEqual(await ids(file, 'SELECT id FROM posts ORDER BY id'), ['enPost1', 'enPost2', 'enPost9']);
    assert.deepEqual(await ids(file, 'SELECT packId FROM installed_packs'), ['en-test']);
  });
});
