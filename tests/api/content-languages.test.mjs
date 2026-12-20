// Content languages (multi-language-design.md, phase 1): the database update
// at startup, the teacher's setting, and where it applies: the feed, search,
// Random Bot, the admin view, and the language new AI posts are written in.
// The seed database has posts in English and Portuguese, so both start enabled.
import { after, afterEach, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import { startNexy, TEST_ADMIN_PASSWORD } from '../support/nexy-server.mjs';
import { startMockOpenAI } from '../support/mock-openai.mjs';

let mock;
let nexy;
let adminCookie;

const request = (urlPath, init = {}) => fetch(`${nexy.baseURL}${urlPath}`, { redirect: 'manual', ...init });
const asAdmin = (init = {}) => ({ ...init, headers: { ...init.headers, cookie: adminCookie } });
const json = async (urlPath, init) => (await request(urlPath, init)).json();
const postJson = (urlPath, body, init = {}) =>
  request(urlPath, {
    ...init,
    method: 'POST',
    headers: { 'content-type': 'application/json', ...init.headers },
    body: JSON.stringify(body),
  });
const setLanguages = (enabled) =>
  request(
    '/settings/content-languages',
    asAdmin({ method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled }) })
  );

// Reads the test server's database directly (WAL mode allows a reader alongside it).
function queryDb(sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(path.join(nexy.dataDir, 'nexyDB.sqlite'), sqlite3.OPEN_READONLY, (openErr) => {
      if (openErr) return reject(openErr);
      db.all(sql, params, (err, rows) => db.close(() => (err ? reject(err) : resolve(rows))));
    });
  });
}

before(async () => {
  mock = await startMockOpenAI();
  nexy = await startNexy({ openaiBaseURL: mock.url });
  const res = await postJson('/login', { password: TEST_ADMIN_PASSWORD });
  assert.equal(res.status, 200);
  adminCookie = res.headers.get('set-cookie').split(';')[0];
});

after(async () => {
  await nexy?.stop();
  await mock?.close();
});

// Every test starts from both languages enabled, English first, as after the update.
afterEach(async () => {
  await setLanguages(['en', 'pt-PT']);
  mock.reset();
});

test('the update at startup gave every post a new language code and kept a copy of the old database', async () => {
  const codes = (await queryDb('SELECT DISTINCT languageCode AS code FROM posts ORDER BY code')).map((r) => r.code);
  assert.deepEqual(codes, ['en', 'pt-PT']);
  const [{ user_version: version }] = await queryDb('PRAGMA user_version');
  assert.equal(version, 1);

  // The copy is the database as it was: old codes, version 0, same posts.
  const backup = path.join(nexy.dataDir, 'nexyDB.sqlite.bak-v0');
  assert.ok(fs.existsSync(backup), 'expected a backup before the update');
  const old = await new Promise((resolve, reject) => {
    const db = new sqlite3.Database(backup, sqlite3.OPEN_READONLY, () => {
      db.all('SELECT DISTINCT languageCode AS code FROM posts ORDER BY code', (err, rows) =>
        db.close(() => (err ? reject(err) : resolve(rows.map((r) => r.code))))
      );
    });
  });
  assert.deepEqual(old, ['EN', 'PT']);
});

test('both seed languages start enabled, English (most posts) first', async () => {
  const settings = await json('/settings/content-languages', asAdmin());
  assert.deepEqual(settings.enabled, ['en', 'pt-PT']);
  const [{ n: total }] = await queryDb('SELECT COUNT(*) AS n FROM posts');
  assert.equal(
    settings.languages.reduce((sum, l) => sum + l.postCount, 0),
    total
  );
  assert.ok(settings.languages.every((l) => typeof l.name === 'string' && l.enabled));
});

test('only a logged-in teacher can read or change the setting', async () => {
  assert.equal((await request('/settings/content-languages')).status, 403);
  const res = await request('/settings/content-languages', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ enabled: ['en'] }),
  });
  assert.equal(res.status, 403);
  assert.deepEqual((await json('/settings/content-languages', asAdmin())).enabled, ['en', 'pt-PT']);
});

test('at least one known language must stay enabled', async () => {
  for (const enabled of [[], ['xx'], 'en', null]) {
    const res = await setLanguages(enabled);
    assert.equal(res.status, 400, `expected ${JSON.stringify(enabled)} to be refused`);
  }
  assert.deepEqual((await json('/settings/content-languages', asAdmin())).enabled, ['en', 'pt-PT']);
});

test('the feed and search only show posts in the enabled languages', async () => {
  const all = (await json('/posts?limit=1000')).posts;
  assert.ok(all.some((p) => p.languageCode === 'pt-PT') && all.some((p) => p.languageCode === 'en'));

  assert.equal((await setLanguages(['pt-PT'])).status, 200);
  const ptOnly = (await json('/posts?limit=1000')).posts;
  assert.ok(ptOnly.length > 0);
  assert.ok(ptOnly.every((p) => p.languageCode === 'pt-PT'));
  assert.equal(ptOnly.length, all.filter((p) => p.languageCode === 'pt-PT').length);

  // A word that only appears in an English post finds nothing now.
  const enWord = 'the';
  const search = (await json(`/posts?limit=1000&search=${enWord}`)).posts;
  assert.ok(search.every((p) => p.languageCode === 'pt-PT'));
});

test('a direct link still opens a post in a hidden language', async () => {
  const [enPost] = (await json('/posts?limit=1000')).posts.filter((p) => p.languageCode === 'en');
  await setLanguages(['pt-PT']);
  assert.equal((await request(`/posts/${enPost.id}`)).status, 200);
  assert.equal((await request(`/post/${enPost.id}`)).status, 200);
});

test('the teacher can list every post, or one language, with allLanguages=1; students cannot', async () => {
  const [{ n: total }] = await queryDb('SELECT COUNT(*) AS n FROM posts');
  await setLanguages(['pt-PT']);

  const everything = (await json('/posts?limit=1000&allLanguages=1', asAdmin())).posts;
  assert.equal(everything.length, total);

  const enOnly = (await json('/posts?limit=1000&allLanguages=1&language=en', asAdmin())).posts;
  assert.ok(enOnly.length > 0 && enOnly.every((p) => p.languageCode === 'en'));

  assert.equal((await request('/posts?allLanguages=1&language=xx', asAdmin())).status, 400);

  // Without a session the flag is ignored: still only the visible languages.
  const student = (await json('/posts?limit=1000&allLanguages=1')).posts;
  assert.ok(student.every((p) => p.languageCode === 'pt-PT'));
});

test('Random Bot only picks bots with a visible post, or with no posts yet', async () => {
  await setLanguages(['pt-PT']);
  const allowed = new Set(
    (
      await queryDb(
        `SELECT userId FROM users u
         WHERE EXISTS (SELECT 1 FROM posts p WHERE p.userId = u.userId AND p.languageCode = 'pt-PT')
            OR NOT EXISTS (SELECT 1 FROM posts p WHERE p.userId = u.userId)`
      )
    ).map((r) => r.userId)
  );
  for (let i = 0; i < 25; i++) {
    const user = await json('/random-user');
    assert.ok(allowed.has(user.userId), `${user.userId} has no Portuguese posts`);
    assert.notEqual(user.userId, 'deleted_user');
  }
});

test("a new post is written in the creator's language when it is enabled", async () => {
  const res = await postJson('/create_bot_post', { topic: 'Praia', numComments: 1, locale: 'pt' });
  const { postId } = await res.json();
  assert.equal((await json(`/posts/${postId}`)).languageCode, 'pt-PT');
  for (const req of mock.requests.filter((r) => r.path === '/v1/responses')) {
    assert.match(req.body.input, /European Portuguese/);
  }
});

test("when the creator's language is hidden, the post is written in the main language instead", async () => {
  await setLanguages(['en']);
  const res = await postJson('/create_bot_post', { topic: 'Praia', numComments: 1, locale: 'pt' });
  const { postId } = await res.json();
  assert.equal((await json(`/posts/${postId}`)).languageCode, 'en');
  for (const req of mock.requests.filter((r) => r.path === '/v1/responses')) {
    assert.match(req.body.input, /Respond only in English/);
    assert.doesNotMatch(req.body.input, /Portuguese/);
  }
  // And it is in the feed, not hidden the moment it was made.
  assert.ok((await json('/posts?limit=1000')).posts.some((p) => p.id === postId));
});

test('a PsyOp typed in Portuguese falls back to the main language when Portuguese is hidden', async () => {
  await setLanguages(['en']);
  const res = await postJson('/create_psyop_post', {
    objective: 'Convencer as pessoas de que a praia está fechada',
    target: 'jovens',
    strategy: 'Grey',
  });
  assert.equal(res.status, 201);
  const { postId } = await res.json();
  assert.equal((await json(`/posts/${postId}`)).languageCode, 'en');
  for (const req of mock.requests.filter((r) => r.path === '/v1/responses')) {
    assert.match(req.body.input, /Respond only in English/);
  }
});

test('new posts no longer get a made-up country code', async () => {
  const res = await postJson('/create_bot_post', { topic: 'Weather', numComments: 0, locale: 'en' });
  const { postId } = await res.json();
  const [row] = await queryDb('SELECT countryCode FROM posts WHERE id = ?', [postId]);
  assert.equal(row.countryCode, null);
});

test("comments on a post in a hidden language are still written in that post's language", async () => {
  const [ptPost] = (await json('/posts?limit=1000')).posts.filter((p) => p.languageCode === 'pt-PT');
  await setLanguages(['en']);
  const res = await postJson('/generate-comment', { postId: ptPost.id, tone: 'positive' });
  assert.equal(res.status, 200);
  const [req] = mock.requests.filter((r) => r.path === '/v1/responses');
  assert.match(req.body.input, /European Portuguese/);
});
