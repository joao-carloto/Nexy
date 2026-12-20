// Human posts with an uploaded photo (POST /create_human_post, multipart). The
// riskiest input in Nexy: a file from a student's device. Runs against the mock
// OpenAI API (tests/support/mock-openai.mjs).
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { startNexy } from '../support/nexy-server.mjs';
import { DEFAULT_TEXT_REPLY, startMockOpenAI } from '../support/mock-openai.mjs';

const IMAGE_EDIT_MODEL = 'gpt-image-2.5-sunburst';
// IPTC digital source type for a photo altered with AI (server/ai_provenance.mjs).
const AI_COMPOSITE = 'compositeWithTrainedAlgorithmicMedia';

let mock;
let nexy;
let photo;

const uploadsDir = (...parts) => path.join(nexy.dataDir, 'uploads', ...parts);
const quarantined = () => fs.readdirSync(uploadsDir('tmp_uploads'));
const postCount = async () => (await (await fetch(`${nexy.baseURL}/posts?limit=1000`)).json()).posts.length;

function createHumanPost({
  postText = 'Look what I saw today!',
  file = photo,
  fileName = 'photo.jpg',
  type = 'image/jpeg',
  locale,
} = {}) {
  const form = new FormData();
  form.append('userId', 'student_01');
  form.append('postText', postText);
  if (locale) form.append('locale', locale);
  if (file) form.append('image', new Blob([file], { type }), fileName);
  return fetch(`${nexy.baseURL}/create_human_post`, { method: 'POST', body: form });
}

before(async () => {
  photo = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 200, g: 160, b: 90 } } })
    .jpeg()
    .toBuffer();
  mock = await startMockOpenAI();
  nexy = await startNexy({ openaiBaseURL: mock.url });
});

after(async () => {
  await nexy?.stop();
  await mock?.close();
});

beforeEach(() => mock.reset());

test('a photo upload becomes a post with an AI-edited image, marked as AI-altered', async () => {
  mock.setTextReply((req) => (Array.isArray(req.body.input) ? 'A sunny street.' : DEFAULT_TEXT_REPLY));

  const res = await createHumanPost({ locale: 'pt' });
  assert.equal(res.status, 200);
  const { success, postId } = await res.json();
  assert.equal(success, true);

  const post = await (await fetch(`${nexy.baseURL}/posts/${postId}`)).json();
  assert.equal(post.userId, 'student_01');
  assert.equal(post.sourceType, 'human');
  assert.equal(post.languageCode, 'pt-PT');
  // The rewritten text, then the caption made from the photo's description.
  assert.equal(post.postText, `${DEFAULT_TEXT_REPLY}</br>${DEFAULT_TEXT_REPLY}`);

  // One edit, with the edit model at low quality (what the cost estimate assumes).
  const edits = mock.requests.filter((r) => r.path === '/v1/images/edits');
  assert.equal(edits.length, 1);
  assert.match(edits[0].rawText, new RegExp(`name="model"\\r\\n\\r\\n${IMAGE_EDIT_MODEL}\\r\\n`));
  assert.match(edits[0].rawText, /name="quality"\r\n\r\nlow\r\n/);

  // The model was shown the photo itself, to describe it.
  const describe = mock.requests.find((r) => Array.isArray(r.body?.input));
  const parts = describe.body.input[0].content;
  assert.ok(parts.some((p) => p.type === 'input_image' && p.image_url.startsWith('data:image/')));

  // Image and thumbnail are served, and carry the EU AI Act marking (IPTC XMP).
  for (const file of [
    uploadsDir('post_images', `${postId}.png`),
    uploadsDir('thumbnails', 'post_images', `${postId}-thumbnail.png`),
  ]) {
    assert.ok(fs.existsSync(file), `missing ${file}`);
    const { xmp } = await sharp(file).metadata();
    assert.ok(xmp && xmp.toString().includes(AI_COMPOSITE), `${path.basename(file)} is not marked as AI-altered`);
  }

  // Nothing is left in the private upload folder.
  assert.deepEqual(quarantined(), []);
});

test('a text file disguised as a PNG is rejected before any AI call, and deleted', async () => {
  const before = await postCount();
  const res = await createHumanPost({
    file: Buffer.from('this is not an image'),
    fileName: 'photo.png',
    type: 'image/png',
  });

  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { success: false, error: 'Failed to process the uploaded image.' });
  assert.equal(await postCount(), before, 'no post was created');
  assert.equal(mock.requests.filter((r) => r.path.startsWith('/v1/images/')).length, 0, 'no image call');
  assert.ok(!mock.requests.some((r) => Array.isArray(r.body?.input)), 'the file was never sent to the model');
  assert.deepEqual(quarantined(), [], 'the upload was deleted');
});

test('a file that is not declared as an image is refused with 400', async () => {
  const res = await createHumanPost({ file: Buffer.from('#!/bin/sh'), fileName: 'script.sh', type: 'text/plain' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { success: false, error: 'Only JPEG, PNG, or WEBP images are allowed.' });
  assert.deepEqual(quarantined(), []);
});

test('a file over 8 MB is refused with 400', async () => {
  const big = Buffer.alloc(8 * 1024 * 1024 + 1, 0);
  const res = await createHumanPost({ file: big, fileName: 'big.jpg' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).success, false);
  assert.deepEqual(quarantined(), []);
});

test('a post with no text is refused, and its photo is not left behind', async () => {
  const res = await createHumanPost({ postText: '   ' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { success: false, error: 'Post text is required' });
  assert.deepEqual(quarantined(), [], 'the uploaded photo was left in the upload folder');
});

test('a post over 500 characters is refused, and its photo is not left behind', async () => {
  const res = await createHumanPost({ postText: 'a'.repeat(501) });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { success: false, error: 'Post text exceeds maximum length of 500 characters' });
  assert.deepEqual(quarantined(), [], 'the uploaded photo was left in the upload folder');
});

test('when OpenAI fails, the error is reported and the photo is not left behind', async () => {
  const before = await postCount();
  mock.setFailure(500);

  const res = await createHumanPost();
  assert.equal(res.status, 500);
  assert.equal((await res.json()).success, false);
  assert.equal(await postCount(), before);
  assert.deepEqual(quarantined(), [], 'the uploaded photo was left in the upload folder');
});

test('HTML in the AI-rewritten text is stored escaped (XSS through generated content)', async () => {
  mock.setTextReply(() => '<img src=x onerror=alert(1)> rewritten');

  const res = await createHumanPost();
  const { postId } = await res.json();
  const post = await (await fetch(`${nexy.baseURL}/posts/${postId}`)).json();
  assert.ok(!post.postText.includes('<img'), `stored unescaped: ${post.postText}`);
  assert.equal(
    post.postText,
    '&lt;img src=x onerror=alert(1)&gt; rewritten</br>&lt;img src=x onerror=alert(1)&gt; rewritten'
  );
});

test("the student's own text reaches the model as written, not HTML-encoded", async () => {
  await createHumanPost({ postText: 'Tom & Jerry <3' });
  const rewrite = mock.requests.find((r) => typeof r.body?.input === 'string');
  assert.match(rewrite.body.input, /"Tom & Jerry <3"/);
});
