// Plain (no-AI) comments: the free route students use in classroom mode.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { startNexy } from '../support/nexy-server.mjs';

let nexy;
let postId;

const getPost = async (id) => (await fetch(`${nexy.baseURL}/posts/${id}`)).json();
const postComment = (body) =>
  fetch(`${nexy.baseURL}/comments`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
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

test('a comment is saved as a human comment and shown last on the post', async () => {
  const before = await getPost(postId);

  const res = await postComment({ postId, userId: 'student_01', commentText: 'Is this source reliable?' });
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { ok: true });

  const after = await getPost(postId);
  assert.equal(after.comments.length, before.comments.length + 1);
  const last = after.comments.at(-1);
  assert.equal(last.userId, 'student_01');
  assert.equal(last.commentText, 'Is this source reliable?');
  assert.equal(last.sourceType, 'human');
});

test('HTML in a comment is stored escaped, so it cannot run in other browsers (XSS)', async () => {
  const attack = '<img src=x onerror="alert(1)">';
  const res = await postComment({ postId, userId: 'student_02', commentText: attack });
  assert.equal(res.status, 201);

  const last = (await getPost(postId)).comments.at(-1);
  assert.ok(!last.commentText.includes('<img'), `stored unescaped: ${last.commentText}`);
  assert.equal(last.commentText, '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

test('a comment on a post that does not exist is rejected with 404', async () => {
  const res = await postComment({ postId: 'does-not-exist', userId: 'student_03', commentText: 'Hello' });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Post not found' });
});
