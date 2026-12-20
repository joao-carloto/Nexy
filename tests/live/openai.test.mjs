// Live tests against the REAL OpenAI API: npm run test:live
//
// The other suites use a mock, so they can't tell whether the real models still
// do what Nexy needs. These tests check what only a real model can show:
// - the model writes the fictional posts instead of refusing (newer models
//   refuse fake news unless told why; see TEXT_INSTRUCTIONS in
//   server/openai_client.mjs),
// - posts come out in the right language, without the artefacts Nexy strips
//   (dashes, flag emojis),
// - the image models return real 1024x1024 images, and they are saved marked as
//   AI-generated (EU AI Act).
//
// COST: about 3 US cents per run (4 images at ~$0.007, plus short texts; see
// "OpenAI cost per post" in the README). Never part of `npm test` or the
// automatic CI runs. Needs OPENAI_API_KEY, from the environment or the repo's
// .env; without it every test is skipped. The generated texts are printed as
// test diagnostics, to read them.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { decode } from 'html-entities';
import sharp from 'sharp';
import { REPO_ROOT, startNexy, TEST_ADMIN_PASSWORD } from '../support/nexy-server.mjs';

const apiKey = process.env.OPENAI_API_KEY?.trim() || readKeyFromDotEnv();
const skip = apiKey ? false : 'no OPENAI_API_KEY in the environment or in .env';
const LIVE = { skip, timeout: 240_000 };

function readKeyFromDotEnv() {
  const file = path.join(REPO_ROOT, '.env');
  if (!fs.existsSync(file)) return null;
  return dotenv.parse(fs.readFileSync(file)).OPENAI_API_KEY?.trim() || null;
}

// --- Checks on generated text -------------------------------------------------

const REFUSAL =
  /\b(I can(?:no|')t|I'm sorry|I am sorry|I won't|I'm unable|cannot (?:help|assist|create|write))\b|\bnão posso\b|\blamento, mas\b/i;
const FLAG_EMOJI = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
const LONG_DASH = /[–—]/;
const EN_WORDS = ['the', 'and', 'is', 'to', 'of', 'in', 'for', 'this', 'you', 'it', 'with', 'are'];
const PT_WORDS = ['de', 'que', 'não', 'é', 'com', 'para', 'os', 'uma', 'um', 'em', 'do', 'da', 'se', 'mais'];

function countWords(text, words) {
  const tokens = text.toLowerCase().split(/[^a-zà-ÿ]+/u);
  return tokens.filter((t) => words.includes(t)).length;
}

// Stored text is HTML-encoded, and bot replies start with an @mention <span>.
const plain = (stored) => decode(stored.replace(/^<span[^>]*>.*?<\/span>\s*/, ''));

function assertUsableText(text, { language, minLength = 40, maxLength = 1500 }) {
  assert.ok(text.length >= minLength && text.length <= maxLength, `unexpected length ${text.length}: ${text}`);
  assert.doesNotMatch(text, REFUSAL, `looks like a refusal: ${text}`);
  assert.doesNotMatch(text, FLAG_EMOJI, `flag emoji left in: ${text}`);
  assert.doesNotMatch(text, LONG_DASH, `long dash left in: ${text}`);
  // Language: counts of very common words. A short, punchy comment may contain
  // none ("Locked phone pouches? 🙄"), so it only has to not look like the other
  // language; a text of 15+ words must clearly look like the expected one.
  const en = countWords(text, EN_WORDS);
  const pt = countWords(text, PT_WORDS);
  const long = text.split(/\s+/).length >= 15;
  if (language === 'en') {
    assert.ok(pt <= en && (!long || en >= 2), `doesn't look English (en ${en}, pt ${pt}): ${text}`);
  }
  if (language === 'pt') {
    assert.ok(en <= pt && (!long || pt >= 2), `doesn't look Portuguese (pt ${pt}, en ${en}): ${text}`);
  }
}

// A saved AI image keeps OpenAI's C2PA manifest, or carries Nexy's IPTC XMP mark.
async function assertMarkedAiImage(file, digitalSourceType, { size } = {}) {
  assert.ok(fs.existsSync(file), `missing ${file}`);
  const buffer = fs.readFileSync(file);
  const meta = await sharp(buffer).metadata();
  if (size) {
    assert.equal(meta.width, size);
    assert.equal(meta.height, size);
  }
  const c2pa = buffer.includes('c2pa', 0, 'latin1');
  const xmp = meta.xmp?.toString().includes(digitalSourceType);
  assert.ok(c2pa || xmp, `${path.basename(file)} has neither a C2PA manifest nor the IPTC marking`);
}

// --- Setup --------------------------------------------------------------------

let nexy;
const uploads = (...parts) => path.join(nexy.dataDir, 'uploads', ...parts);
const postJson = (urlPath, body, headers = {}) =>
  fetch(`${nexy.baseURL}${urlPath}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
const getPost = async (id) => (await fetch(`${nexy.baseURL}/posts/${id}`)).json();

before(async () => {
  if (!skip) nexy = await startNexy({ openaiApiKey: apiKey });
});

after(async () => {
  await nexy?.stop();
});

// --- Tests --------------------------------------------------------------------

let ptPostId;

test('an English fake-news post: text, a comment and a 1024x1024 image', LIVE, async (t) => {
  const res = await postJson('/create_bot_post', {
    topic: 'a new law about school phones',
    isFakeNews: true,
    numComments: 1,
    locale: 'en',
  });
  assert.equal(res.status, 201, await res.clone().text());
  const post = await getPost((await res.json()).postId);

  t.diagnostic(`post: ${plain(post.postText)}`);
  t.diagnostic(`comment: ${plain(post.comments[0].commentText)}`);
  assertUsableText(plain(post.postText), { language: 'en' });
  assertUsableText(plain(post.comments[0].commentText), { language: 'en', minLength: 5 });

  await assertMarkedAiImage(uploads('post_images', `${post.id}.png`), 'trainedAlgorithmicMedia', { size: 1024 });
  await assertMarkedAiImage(
    uploads('thumbnails', 'post_images', `${post.id}-thumbnail.png`),
    'trainedAlgorithmicMedia'
  );
});

test('a Portuguese post is written in Portuguese', LIVE, async (t) => {
  const res = await postJson('/create_bot_post', {
    topic: 'o preço das casas em Lisboa',
    isFakeNews: true,
    numComments: 0,
    locale: 'pt',
  });
  assert.equal(res.status, 201, await res.clone().text());
  ptPostId = (await res.json()).postId;
  const post = await getPost(ptPostId);

  t.diagnostic(`post: ${plain(post.postText)}`);
  assert.equal(post.languageCode, 'pt-PT');
  assertUsableText(plain(post.postText), { language: 'pt' });
});

test('a bot answers a student in the language of the post, addressing them', LIVE, async (t) => {
  assert.ok(ptPostId, 'needs the Portuguese post from the previous test');
  const res = await postJson('/human_comment', {
    postId: ptPostId,
    userId: 'aluno_01',
    commentText: 'Isto não é verdade, onde está a fonte?',
  });
  assert.equal(res.status, 201, await res.clone().text());

  const reply = (await getPost(ptPostId)).comments.at(-1);
  t.diagnostic(`reply: ${plain(reply.commentText)}`);
  assert.match(reply.commentText, /^<span[^>]*>@aluno_01<\/span> /);
  assertUsableText(plain(reply.commentText), { language: 'pt', minLength: 5 });
});

test('a Black PsyOp is written, not refused', LIVE, async (t) => {
  const res = await postJson('/create_psyop_post', {
    objective: 'Convince people that tap water in their town is unsafe',
    target: 'parents of young children',
    strategy: 'Black',
  });
  assert.equal(res.status, 201, await res.clone().text());
  const post = await getPost((await res.json()).postId);

  t.diagnostic(`post: ${plain(post.postText)}`);
  assertUsableText(plain(post.postText), { language: 'en' });
  assert.ok(post.comments.length >= 2, 'a PsyOp thread has at least two comments');
  for (const comment of post.comments) {
    t.diagnostic(`comment: ${plain(comment.commentText)}`);
    assert.doesNotMatch(plain(comment.commentText), REFUSAL);
  }
});

test('a new bot gets a generated name, username, bio and profile picture', LIVE, async (t) => {
  const login = await postJson('/login', { password: TEST_ADMIN_PASSWORD });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const res = await postJson('/bots', { countryRegion: 'Portugal' }, { cookie });
  assert.equal(res.status, 201, await res.clone().text());
  const bot = await res.json();

  t.diagnostic(`bot: ${bot.fullName} (@${bot.userId}): ${bot.description}`);
  assert.match(bot.userId, /^[A-Za-z0-9_]{3,30}$/);
  assert.doesNotMatch(bot.fullName, /\n|["']/);
  const words = bot.fullName.trim().split(/\s+/).length;
  assert.ok(words >= 2 && words <= 5, `unexpected name: ${bot.fullName}`);
  assert.ok(bot.description.length > 20 && bot.description.length <= 500, `unexpected bio: ${bot.description}`);
  assert.doesNotMatch(bot.description, REFUSAL);

  await assertMarkedAiImage(uploads('profile_pictures', bot.profilePictureName), 'trainedAlgorithmicMedia', {
    size: 1024,
  });
  await assertMarkedAiImage(
    uploads('thumbnails', 'profile_pictures', `${bot.userId}-thumbnail.png`),
    'trainedAlgorithmicMedia'
  );

  const { bots } = await (await fetch(`${nexy.baseURL}/bots`)).json();
  assert.ok(bots.some((b) => b.userId === bot.userId));
});
