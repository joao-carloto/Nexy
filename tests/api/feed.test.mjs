// Read-only API: the feed, single posts, bots and status endpoints, served from
// the seed database with no OpenAI key.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startNexy } from '../support/nexy-server.mjs';

let nexy;
const get = (path, init) => fetch(`${nexy.baseURL}${path}`, { redirect: 'manual', ...init });

before(async () => {
  nexy = await startNexy();
});

after(async () => {
  await nexy?.stop();
});

test('the root URL redirects to the latest posts feed', async () => {
  const res = await get('/');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/latest_posts.html');
});

test('GET /posts returns up to 20 posts, newest first, each with its image file name', async () => {
  const res = await get('/posts');
  assert.equal(res.status, 200);
  const { posts } = await res.json();

  assert.ok(posts.length > 0, 'the seed database should contain posts');
  assert.ok(posts.length <= 20, `default limit is 20, got ${posts.length}`);
  for (let i = 1; i < posts.length; i++) {
    assert.ok(posts[i - 1].createdAt >= posts[i].createdAt, 'posts must be sorted newest first');
  }
  for (const post of posts) {
    assert.equal(post.imageFileName, `${post.id}.png`);
  }
});

test('GET /posts honours the limit parameter', async () => {
  const { posts } = await (await get('/posts?limit=3')).json();
  assert.equal(posts.length, 3);
});

test('GET /posts?search= filters by post text, ignoring case', async () => {
  const { posts: all } = await (await get('/posts?limit=1000')).json();
  // A word from a real post, so the test works with any seed content.
  const word = all
    .flatMap((p) => p.postText.split(/[^A-Za-zÀ-ÿ]+/))
    .find((w) => w.length >= 6)
    .toLowerCase();

  const { posts } = await (await get(`/posts?limit=1000&search=${encodeURIComponent(word.toUpperCase())}`)).json();
  assert.ok(posts.length > 0, `expected at least one post containing "${word}"`);
  for (const post of posts) {
    assert.ok(post.postText.toLowerCase().includes(word), `"${word}" not found in: ${post.postText}`);
  }
  assert.ok(posts.length < all.length || all.every((p) => p.postText.toLowerCase().includes(word)));
});

test('GET /posts/:id returns the post with its comments, oldest comment first', async () => {
  const { posts } = await (await get('/posts?limit=1000')).json();
  // Pick a post that has comments; the seed world has many.
  let post;
  for (const candidate of posts) {
    const details = await (await get(`/posts/${candidate.id}`)).json();
    if (details.comments.length >= 2) {
      post = details;
      break;
    }
  }
  assert.ok(post, 'expected a seeded post with at least two comments');
  assert.equal(post.imageFileName, `${post.id}.png`);
  for (let i = 1; i < post.comments.length; i++) {
    assert.ok(post.comments[i - 1].createdAt <= post.comments[i].createdAt, 'comments must be oldest first');
  }
  for (const comment of post.comments) {
    assert.equal(comment.postId, post.id);
  }
});

test('GET /posts/:id answers 404 for an unknown post', async () => {
  const res = await get('/posts/does-not-exist');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Post not found' });
});

test('/post/:id serves the post page for a real post and the 404 page otherwise', async () => {
  const { posts } = await (await get('/posts?limit=1')).json();

  const found = await get(`/post/${posts[0].id}`);
  assert.equal(found.status, 200);
  assert.match(found.headers.get('content-type'), /text\/html/);

  const missing = await get('/post/does-not-exist');
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type'), /text\/html/);
});

test('GET /random-user never returns the "deleted user" placeholder account', async () => {
  for (let i = 0; i < 25; i++) {
    const user = await (await get('/random-user')).json();
    assert.ok(user.userId, 'a user is returned');
    assert.notEqual(user.userId, 'deleted_user');
  }
});

test('GET /bots lists the bots sorted by name, without the placeholder account', async () => {
  const { bots } = await (await get('/bots')).json();
  assert.ok(bots.length > 0);
  assert.ok(!bots.some((b) => b.userId === 'deleted_user'));
  const names = bots.map((b) => b.fullName);
  assert.deepEqual(names, [...names].sort(), 'bots must be ordered by fullName');
});

test('GET /ai/status reports no AI, and that it can be set up from this computer', async () => {
  const status = await (await get('/ai/status')).json();
  assert.deepEqual(status, { available: false, canConfigure: true });
});

test('an unknown route answers JSON 404 to API clients and the 404 page to browsers', async () => {
  const api = await get('/no-such-route', { headers: { accept: 'application/json' } });
  assert.equal(api.status, 404);
  assert.deepEqual(await api.json(), { error: 'Not Found' });

  const browser = await get('/no-such-route', { headers: { accept: 'text/html' } });
  assert.equal(browser.status, 404);
  assert.match(browser.headers.get('content-type'), /text\/html/);
});
