// With no OpenAI key, every AI route must fail early with a clean
// { error: 'ai_not_configured' } (the pages turn it into an explanation for
// the teacher), and must not write anything to the database first.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startNexy, TEST_ADMIN_PASSWORD } from '../support/nexy-server.mjs';

let nexy;
let postId;

const postJson = (path, body, headers = {}) =>
  fetch(`${nexy.baseURL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

before(async () => {
  nexy = await startNexy();
  const { posts } = await (await fetch(`${nexy.baseURL}/posts?limit=1`)).json();
  postId = posts[0].id;
});

after(async () => {
  await nexy?.stop();
});

const aiRoutes = [
  ['/create_bot_post', () => ({ topic: 'Weather', numComments: 1 })],
  ['/create_psyop_post', () => ({ objective: 'Sell more ice cream', strategy: 'Grey' })],
  ['/create_human_post', () => ({ userId: 'student_01', postText: 'My first post' })],
  ['/human_comment', () => ({ postId, userId: 'student_01', commentText: 'I disagree' })],
  ['/generate-comment', () => ({ postId, tone: 'negative' })],
];

for (const [path, body] of aiRoutes) {
  test(`POST ${path} answers 503 ai_not_configured`, async () => {
    const res = await postJson(path, body());
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'ai_not_configured' });
  });
}

test('the refused human comment was not saved', async () => {
  const { comments } = await (await fetch(`${nexy.baseURL}/posts/${postId}`)).json();
  assert.ok(!comments.some((c) => c.commentText === 'I disagree'));
});

test('creating a bot needs a session first, then answers 503 ai_not_configured', async () => {
  const anonymous = await postJson('/bots', { fullName: 'Test Bot' });
  assert.equal(anonymous.status, 403);

  const login = await postJson('/login', { password: TEST_ADMIN_PASSWORD });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const res = await postJson('/bots', { fullName: 'Test Bot' }, { cookie });
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: 'ai_not_configured' });
});
