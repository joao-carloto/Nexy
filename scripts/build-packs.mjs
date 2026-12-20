// Builds the sample content packs shipped inside the packaged app, one folder
// per pack under resources/packs/<packId>/, from the authoring database
// (server/data/nexyDB.sqlite) and its images. See server/packs.mjs for the
// format and how packs are added, topped up and removed.
//
// Which packs exist is set in packs/packs.json: one entry per pack, with its
// language. A pack holds every post in its language, those posts' comments,
// and every bot that wrote or commented on them, so a bot active in two
// languages is in both packs. includeUnusedUsers puts bots with no posts or
// comments at all into that pack.
//
// "version" is shown to teachers and recorded when a pack is installed; bump
// it when a pack's content changes. Installed apps add new sample posts at
// their next launch whatever the version (posts the teacher deleted stay
// deleted), and edits to posts already shipped are not applied to installs.
//
// Images are recompressed to JPEG bytes, keeping every filename and extension
// as-is (the app and browsers sniff the format), and marked as AI-generated in
// their metadata, since recompressing drops OpenAI's C2PA manifests.
//
// Run with: npm run build:packs (check:seed runs first)
import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { AI_GENERATED, AI_COMPOSITE, withAiProvenance } from '../server/ai_provenance.mjs';
import { normalizeLanguage } from '../server/languages.mjs';
import { PACK_FORMAT_VERSION, readPack } from '../server/packs.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SOURCE_DB = path.join(REPO_ROOT, 'server', 'data', 'nexyDB.sqlite');
const SOURCE_UPLOADS = path.join(REPO_ROOT, 'server', 'data', 'uploads');
const CONFIG_FILE = path.join(REPO_ROOT, 'packs', 'packs.json');
const OUTPUT_ROOT = path.join(REPO_ROOT, 'resources', 'packs');

const DELETED_USER_ID = 'deleted_user';
const JPEG_OPTIONS = { quality: 82, mozjpeg: true };

function queryAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

// Reads through SQLite (never the file alone), so changes still in the
// database's WAL file are included.
async function loadAuthoringData() {
  const db = new sqlite3.Database(SOURCE_DB, sqlite3.OPEN_READONLY);
  try {
    const posts = await queryAll(db, 'SELECT * FROM posts ORDER BY createdAt, id');
    const comments = await queryAll(db, 'SELECT * FROM comments ORDER BY createdAt, commentId');
    const users = await queryAll(db, 'SELECT * FROM users ORDER BY userId');
    return { posts, comments, users };
  } finally {
    await new Promise((resolve) => db.close(resolve));
  }
}

// Human posts in the demo world are real photos altered by the AI edit (the
// pigeon); everything else is fully AI-generated.
function sourceTypeFor(relativePath, humanPostIds) {
  const isPostImage = relativePath.startsWith('post_images/') || relativePath.startsWith('thumbnails/post_images/');
  const id = path.parse(relativePath).name.replace(/-thumbnail$/, '');
  return isPostImage && humanPostIds.has(id) ? AI_COMPOSITE : AI_GENERATED;
}

async function writeImage(relativePath, outDir, humanPostIds) {
  const source = path.join(SOURCE_UPLOADS, relativePath);
  if (!fs.existsSync(source)) throw new Error(`Missing image: server/data/uploads/${relativePath}`);
  const dest = path.join(outDir, 'uploads', relativePath);
  await fs.promises.mkdir(path.dirname(dest), { recursive: true });
  // Thumbnails carry an alpha channel; JPEG has none, so transparent pixels
  // become white. These are opaque photos, so this changes nothing visible.
  let pipeline = sharp(source).jpeg(JPEG_OPTIONS).flatten({ background: '#ffffff' });
  pipeline = withAiProvenance(pipeline, sourceTypeFor(relativePath, humanPostIds));
  const buffer = await pipeline.toBuffer();
  await fs.promises.writeFile(dest, buffer);
  return buffer.length;
}

async function buildPack(config, data) {
  const { packId, language, version, title, includeUnusedUsers } = config;
  if (normalizeLanguage(language) !== language) throw new Error(`${packId}: unknown language "${language}"`);
  const outDir = path.join(OUTPUT_ROOT, packId);
  await fs.promises.mkdir(outDir, { recursive: true });

  // Older authoring databases still say 'EN' / 'PT'.
  const posts = data.posts.filter((p) => normalizeLanguage(p.languageCode) === language);
  const postIds = new Set(posts.map((p) => p.id));
  const comments = data.comments.filter((c) => postIds.has(c.postId));

  const userIds = new Set([...posts.map((p) => p.userId), ...comments.map((c) => c.userId)]);
  if (includeUnusedUsers) {
    const used = new Set([...data.posts.map((p) => p.userId), ...data.comments.map((c) => c.userId)]);
    for (const u of data.users) if (!used.has(u.userId)) userIds.add(u.userId);
  }
  userIds.delete(DELETED_USER_ID);
  const users = data.users.filter((u) => userIds.has(u.userId));

  const humanPostIds = new Set(posts.filter((p) => p.sourceType === 'human').map((p) => p.id));
  const images = [
    ...posts.flatMap((p) => [`post_images/${p.id}.png`, `thumbnails/post_images/${p.id}-thumbnail.png`]),
    ...users
      .filter((u) => u.profilePictureName)
      .flatMap((u) => [
        `profile_pictures/${u.profilePictureName}`,
        `thumbnails/profile_pictures/${u.userId}-thumbnail.png`,
      ]),
  ];
  let sizeBytes = 0;
  for (const rel of images) sizeBytes += await writeImage(rel, outDir, humanPostIds);

  const write = (name, value) =>
    fs.promises.writeFile(path.join(outDir, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`);
  await write(
    'posts',
    posts.map((p) => ({
      id: p.id,
      userId: p.userId,
      postText: p.postText,
      createdAt: p.createdAt,
      countryCode: p.countryCode ?? null,
      sourceType: p.sourceType ?? null,
    }))
  );
  await write(
    'comments',
    comments.map((c) => ({
      postId: c.postId,
      userId: c.userId,
      commentText: c.commentText,
      createdAt: c.createdAt,
      sourceType: c.sourceType ?? null,
    }))
  );
  await write(
    'users',
    users.map((u) => ({
      userId: u.userId,
      fullName: u.fullName,
      profilePictureName: u.profilePictureName ?? null,
      description: u.description ?? null,
      countryRegion: u.countryRegion ?? null,
    }))
  );
  await write('manifest', {
    formatVersion: PACK_FORMAT_VERSION,
    packId,
    language,
    version,
    title,
    builtAt: new Date().toISOString(),
    posts: posts.length,
    comments: comments.length,
    users: users.length,
    files: images.length,
    sizeBytes,
  });

  readPack(outDir); // fails the build if the result isn't a readable pack
  console.log(
    `${packId}: ${posts.length} posts, ${comments.length} comments, ${users.length} bots, ` +
      `${images.length} images (${(sizeBytes / 1024 / 1024).toFixed(1)} MB)`
  );
  return posts.length;
}

async function main() {
  const { packs } = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  const data = await loadAuthoringData();
  await fs.promises.rm(OUTPUT_ROOT, { recursive: true, force: true });

  let packed = 0;
  for (const config of packs) packed += await buildPack(config, data);

  // Every post must land in some pack; a post in a language with no pack
  // would silently disappear from installs.
  if (packed !== data.posts.length) {
    const languages = new Set(packs.map((p) => p.language));
    const left = data.posts.filter((p) => !languages.has(normalizeLanguage(p.languageCode)));
    throw new Error(
      `${left.length} post(s) are in a language with no pack: ` +
        left.map((p) => `${p.id} (${p.languageCode})`).join(', ')
    );
  }
  console.log(`Packs written to ${path.relative(REPO_ROOT, OUTPUT_ROOT)}`);
}

main().catch((err) => {
  console.error('build-packs failed:', err.message);
  process.exitCode = 1;
});
