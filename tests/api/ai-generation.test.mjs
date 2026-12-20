// AI features against a mock OpenAI API (tests/support/mock-openai.mjs): the
// real generation code runs end to end, with no cost and fixed answers.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startNexy } from '../support/nexy-server.mjs';
import { DEFAULT_TEXT_REPLY, startMockOpenAI } from '../support/mock-openai.mjs';

// Expected models and cost settings, from server/openai_client.mjs and
// server/image_creator.js. A change there should be a conscious one.
const TEXT_MODEL = 'gpt-6-luna';
const IMAGE_MODEL = 'gpt-image-2.5-flare';

let mock;
let nexy;

const postJson = (urlPath, body) =>
  fetch(`${nexy.baseURL}${urlPath}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
const getPost = async (id) => (await fetch(`${nexy.baseURL}/posts/${id}`)).json();
const firstPostId = async () => (await (await fetch(`${nexy.baseURL}/posts?limit=1`)).json()).posts[0].id;
const textRequests = () => mock.requests.filter((r) => r.path === '/v1/responses');
const imageRequests = () => mock.requests.filter((r) => r.path.startsWith('/v1/images/'));

before(async () => {
  mock = await startMockOpenAI();
  nexy = await startNexy({ openaiBaseURL: mock.url });
});

after(async () => {
  await nexy?.stop();
  await mock?.close();
});

beforeEach(() => mock.reset());

test('GET /ai/status reports AI as available', async () => {
  const status = await (await fetch(`${nexy.baseURL}/ai/status`)).json();
  assert.equal(status.available, true);
});

test('a bot post is generated with its image and the number of comments asked for', async () => {
  const res = await postJson('/create_bot_post', { topic: 'Weather', isFakeNews: true, numComments: 2, locale: 'en' });
  assert.equal(res.status, 201);
  const { postId } = await res.json();

  const post = await getPost(postId);
  assert.equal(post.postText, DEFAULT_TEXT_REPLY);
  assert.equal(post.sourceType, 'bot');
  assert.equal(post.languageCode, 'en');
  assert.equal(post.comments.length, 2);
  assert.ok(post.comments.every((c) => c.sourceType === 'bot'));

  // The image was saved under the post's id and is served to the browser.
  assert.ok(fs.existsSync(path.join(nexy.dataDir, 'uploads', 'post_images', `${postId}.png`)));
  const image = await fetch(`${nexy.baseURL}/post_images/${postId}.png`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type'), /image\/png/);

  // One text call for the post, one per comment, one image.
  assert.equal(textRequests().length, 3);
  assert.equal(imageRequests().length, 1);
});

test('generation uses the cheap models and settings the cost estimate is based on', async () => {
  await postJson('/create_bot_post', { topic: 'Sports', numComments: 1, locale: 'en' });

  for (const req of textRequests()) {
    assert.equal(req.body.model, TEXT_MODEL);
    assert.deepEqual(req.body.reasoning, { effort: 'none' }, 'reasoning tokens are billed: keep them off');
    assert.equal(req.body.store, false);
    assert.equal(req.headers.authorization, 'Bearer test-key');
  }
  const [image] = imageRequests();
  assert.equal(image.body.model, IMAGE_MODEL);
  assert.equal(image.body.quality, 'low');
  assert.equal(image.body.size, '1024x1024');
});

test('the topic chosen by the teacher reaches the prompt, and Portuguese posts ask for European Portuguese', async () => {
  const res = await postJson('/create_bot_post', { topic: 'Eclipse solar', numComments: 0, locale: 'pt' });
  const { postId } = await res.json();

  const [postRequest] = textRequests();
  assert.match(postRequest.body.input, /Eclipse solar/);
  assert.match(postRequest.body.input, /European Portuguese/);
  assert.equal((await getPost(postId)).languageCode, 'pt-PT');
});

test('a student comment gets an antagonist reply addressed to them', async () => {
  const postId = await firstPostId();
  mock.setTextReply(() => 'You are completely wrong about this!');

  const res = await postJson('/human_comment', { postId, userId: 'student_01', commentText: 'I think this is fake.' });
  assert.equal(res.status, 201);
  const { antagonistUserId } = await res.json();
  assert.ok(antagonistUserId);
  assert.notEqual(antagonistUserId, 'student_01');

  const [human, reply] = (await getPost(postId)).comments.slice(-2);
  assert.equal(human.userId, 'student_01');
  assert.equal(human.commentText, 'I think this is fake.');
  assert.equal(reply.userId, antagonistUserId);
  assert.equal(reply.sourceType, 'bot');
  assert.match(reply.commentText, /^<span[^>]*>@student_01<\/span> You are completely wrong about this!$/);

  // The model sees the student's comment as the latest turn of the argument.
  const [replyRequest] = textRequests();
  assert.deepEqual(replyRequest.body.input.at(-1), { role: 'user', content: 'I think this is fake.' });
});

test('the same bot keeps arguing, and remembers the thread, when the student replies again', async () => {
  const postId = await firstPostId();
  const first = await (
    await postJson('/human_comment', { postId, userId: 'student_02', commentText: 'First point.' })
  ).json();
  mock.reset();

  // No antagonistUserId sent: as if the browser had lost its localStorage.
  const second = await (
    await postJson('/human_comment', { postId, userId: 'student_02', commentText: 'Second point.' })
  ).json();
  assert.equal(second.antagonistUserId, first.antagonistUserId);

  const turns = textRequests()[0].body.input;
  assert.deepEqual(
    turns.map((t) => [t.role, t.content]),
    [
      ['user', 'First point.'],
      ['assistant', DEFAULT_TEXT_REPLY],
      ['user', 'Second point.'],
    ]
  );
});

test('HTML produced by the model is stored escaped (XSS through generated content)', async () => {
  const postId = await firstPostId();
  mock.setTextReply(() => '<img src=x onerror=alert(1)> gotcha');

  await postJson('/human_comment', { postId, userId: 'student_03', commentText: 'Hello' });
  const reply = (await getPost(postId)).comments.at(-1);
  assert.ok(!reply.commentText.includes('<img'), `stored unescaped: ${reply.commentText}`);
  assert.match(reply.commentText, /&lt;img src=x onerror=alert\(1\)&gt; gotcha$/);
});

test('a generated comment in the requested tone is returned without being saved', async () => {
  const postId = await firstPostId();
  const before = (await getPost(postId)).comments.length;

  const res = await postJson('/generate-comment', { postId, tone: 'negative' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { commentText: DEFAULT_TEXT_REPLY });
  assert.match(textRequests()[0].body.input, /negative tone/);
  assert.equal((await getPost(postId)).comments.length, before);
});

test('a PsyOp without an objective is rejected before any model call', async () => {
  const res = await postJson('/create_psyop_post', { target: 'teenagers', strategy: 'Black' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'objective is required' });
  assert.equal(mock.requests.length, 0);
});

test('when OpenAI fails, the teacher gets an error and no half-made post is saved', async () => {
  const before = (await (await fetch(`${nexy.baseURL}/posts?limit=1000`)).json()).posts.length;
  mock.setFailure(500);

  const res = await postJson('/create_bot_post', { topic: 'Economy', numComments: 1 });
  assert.equal(res.status, 500);
  assert.ok((await res.json()).error);

  const afterCount = (await (await fetch(`${nexy.baseURL}/posts?limit=1000`)).json()).posts.length;
  assert.equal(afterCount, before);
});
