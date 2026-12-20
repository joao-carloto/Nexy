// Teacher (admin) session: login, the signed session cookie, and the routes it
// protects. /login allows 10 attempts per 15 minutes, so this file logs in once
// and reuses the cookie.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import { startNexy, TEST_ADMIN_PASSWORD, TEST_ADMIN_TOKEN_SECRET } from '../support/nexy-server.mjs';

let nexy;
let adminCookie;

const request = (path, init = {}) => fetch(`${nexy.baseURL}${path}`, { redirect: 'manual', ...init });
const asAdmin = (cookie = adminCookie) => ({ headers: { cookie } });
const adminStatus = async (cookie) =>
  (await (await request('/admin/status', cookie ? asAdmin(cookie) : {})).json()).authenticated;

// Builds a session token the way server/app.mjs does, to test expiry with a
// correctly signed but old token.
function signedToken(issuedAtMs) {
  const issuedAt = String(issuedAtMs);
  const signature = crypto
    .createHmac('sha256', TEST_ADMIN_TOKEN_SECRET)
    .update(`${TEST_ADMIN_PASSWORD}.${issuedAt}`)
    .digest('hex');
  return `adminAuth=${issuedAt}.${signature}`;
}

before(async () => {
  nexy = await startNexy();
});

after(async () => {
  await nexy?.stop();
});

test('a wrong password is refused and sets no cookie', async () => {
  const res = await request('/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'wrong' }),
  });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('set-cookie'), null);
});

test('the right password starts a one-hour, HttpOnly, SameSite=Strict session', async () => {
  const res = await request('/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: TEST_ADMIN_PASSWORD }),
  });
  assert.equal(res.status, 200);

  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /^adminAuth=\d+\.[0-9a-f]{64};/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Max-Age=3600/);

  adminCookie = setCookie.split(';')[0];
  assert.equal(await adminStatus(adminCookie), true);
});

test('without a session, /admin/status is false', async () => {
  assert.equal(await adminStatus(null), false);
});

test('a session token with a tampered signature is rejected', async () => {
  const last = adminCookie.at(-1);
  const tampered = adminCookie.slice(0, -1) + (last === '0' ? '1' : '0');
  assert.equal(await adminStatus(tampered), false);
});

test('a correctly signed token older than one hour is rejected', async () => {
  assert.equal(await adminStatus(signedToken(Date.now() - 5 * 60 * 1000)), true, 'control: a recent token works');
  assert.equal(await adminStatus(signedToken(Date.now() - 61 * 60 * 1000)), false);
});

test('the management pages redirect to login without a session and open with one', async () => {
  for (const page of ['/manage_posts.html', '/manage_bots.html']) {
    const anonymous = await request(page);
    assert.equal(anonymous.status, 302, page);
    assert.equal(anonymous.headers.get('location'), '/login.html');

    const admin = await request(page, asAdmin());
    assert.equal(admin.status, 200, page);
  }
});

test('deleting a post needs a session, then removes the post', async () => {
  const { posts } = await (await request('/posts?limit=1')).json();
  const { id } = posts[0];

  const anonymous = await request(`/posts/${id}`, { method: 'DELETE' });
  assert.equal(anonymous.status, 403);
  assert.equal((await request(`/posts/${id}`)).status, 200, 'the post is still there');

  const admin = await request(`/posts/${id}`, { method: 'DELETE', ...asAdmin() });
  assert.equal(admin.status, 200);
  assert.equal((await request(`/posts/${id}`)).status, 404, 'the post is gone');
});

// Runs SQL on the test server's database (WAL mode allows it alongside the server).
function sql(statement, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(path.join(nexy.dataDir, 'nexyDB.sqlite'), () =>
      db.all(statement, params, (err, rows) => db.close(() => (err ? reject(err) : resolve(rows))))
    );
  });
}

test('deleting a sample post remembers it, so sample content top-ups never bring it back', async () => {
  const { posts } = await (await request('/posts?limit=3')).json();
  const [sample, classPost] = posts;
  // The test database comes from the authoring database, which has no packs:
  // mark one post as sample content, as an installed pack would.
  await sql("UPDATE posts SET packId = 'en-core' WHERE id = ?", [sample.id]);

  assert.equal((await request(`/posts/${sample.id}`, { method: 'DELETE', ...asAdmin() })).status, 200);
  assert.equal((await request(`/posts/${classPost.id}`, { method: 'DELETE', ...asAdmin() })).status, 200);

  const removed = await sql('SELECT packId, postId FROM removed_pack_posts');
  assert.deepEqual(removed, [{ packId: 'en-core', postId: sample.id }], 'only the sample post is remembered');
});

test('deleting a comment needs a session, then removes only that comment', async () => {
  const { posts } = await (await request('/posts?limit=1000')).json();
  let post;
  for (const { id } of posts) {
    const candidate = await (await request(`/posts/${id}`)).json();
    if (candidate.comments.length >= 2) {
      post = candidate;
      break;
    }
  }
  assert.ok(post, 'the seed has a post with at least two comments');
  const [target, ...others] = post.comments;

  const anonymous = await request(`/comments/${target.commentId}`, { method: 'DELETE' });
  assert.equal(anonymous.status, 403);

  const admin = await request(`/comments/${target.commentId}`, { method: 'DELETE', ...asAdmin() });
  assert.equal(admin.status, 200);

  const after = await (await request(`/posts/${post.id}`)).json();
  assert.equal(after.postText, post.postText, 'the post is still there');
  assert.deepEqual(
    after.comments.map((c) => c.commentId),
    others.map((c) => c.commentId),
    'only the chosen comment is gone'
  );

  const again = await request(`/comments/${target.commentId}`, { method: 'DELETE', ...asAdmin() });
  assert.equal(again.status, 404, 'an already deleted comment is not found');
  const invalid = await request('/comments/not-a-number', { method: 'DELETE', ...asAdmin() });
  assert.equal(invalid.status, 400);
});

test('deleting a bot moves its posts to the "deleted user" account instead of orphaning them', async () => {
  const { posts } = await (await request('/posts?limit=1000')).json();
  const post = posts.find((p) => p.userId !== 'deleted_user');
  const botId = post.userId;

  assert.equal((await request(`/bots/${botId}`, { method: 'DELETE' })).status, 403, 'needs a session');

  const res = await request(`/bots/${botId}`, { method: 'DELETE', ...asAdmin() });
  assert.equal(res.status, 200);

  const { bots } = await (await request('/bots')).json();
  assert.ok(!bots.some((b) => b.userId === botId), 'the bot is no longer listed');
  const after = await (await request(`/posts/${post.id}`)).json();
  assert.equal(after.userId, 'deleted_user');
  assert.ok(!after.comments.some((c) => c.userId === botId), 'its comments were reassigned too');
});

test('the "deleted user" placeholder itself cannot be deleted', async () => {
  const res = await request('/bots/deleted_user', { method: 'DELETE', ...asAdmin() });
  assert.equal(res.status, 400);
});

test('logout clears the session cookie', async () => {
  const res = await request('/logout', asAdmin());
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/login.html');
  assert.match(res.headers.get('set-cookie'), /^adminAuth=;.*Max-Age=0/);
});
