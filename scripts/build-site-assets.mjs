// Builds the images used by the GitHub Pages site (docs/) from the seed data.
//
// The "Spot the fake" challenge on the site shows real posts from the sample
// content. Their images in server/data/uploads are 1024px PNGs (about 1.5 MB
// each), far too heavy for a web page, so this script writes small JPEG copies
// into docs/assets/. Run it again whenever the challenge's post list changes or
// the seed images are regenerated:
//
//   node scripts/build-site-assets.mjs
//
// The post texts themselves are copied by hand into docs/index.html and
// docs/pt/index.html; this script only handles images.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uploads = path.join(root, 'server', 'data', 'uploads');
const out = path.join(root, 'docs', 'assets');

// Post id -> author userId, for every post the challenge shows.
const POSTS = {
  '5RIsi1gyYrN': 'sparkyPine62',
  CSz2mXz9FNo: 'userLabyrinth92',
  NcmZ2xzsepA: 'TobyVickers',
  '4pWJyUt8sNl': 'userID_78945',
  DaQJv1LFgQb: 'MadsHarperLee',
  zhK0pTThjCV: 'AyoMbeki24',
  n3GKZKxF7Pc: 'MayaChandz',
  oFoqLlqKpme: 'SpaceOtter1992',
  mVExJ6Qdg8Z: 'zephyr72',
  laeqWgoFeFS: 'MadsHarperLee',
  wPD538pFzNu: 'swiftquill',
  idPcBbq3N2g: 'adventurer1987',
  SNX3xkPXNyB: 'quantumQuokka',
  qyffELRFiaD: 'ingastrudel',
  sRXMepDW8YL: 'sandrasobral',
  UmUfMNZ3fni: 'ZephyrNova7',
  '7bWdXFyasTd': 'edsonmarcondes',
  PnPgitKDblu: 'stargazerkid77',
  tEbAY8SQVD6: 'starchaser1992',
  khqYwZ8J83B: 'zephyr78',
  m5F94kSPS1n: 'jordanmitchell',
  '7vQ5t8KlBoS': 'JoseCalcasCurtas',
  jOygsYEzP0O: 'MayaBennett42',
  '7Pg4CuP9StE': 'AveryC83',
  xpMlJxs46TM: 'ZeCinto',
  // The Portuguese page's challenge (docs/pt/index.html) uses posts from the
  // pt-PT sample pack instead.
  '491WciFzQL8': 'tiagolopes_04',
  r5flaE3sPOZ: 'bompreco_ofertas',
  '7ALsAGFBsNm': 'sandrasobral',
  mDZCCBI3FlG: 'LuisaM36',
  ehK1c36qKby: 'vitoriafit',
  K4U8N7vADZk: 'vvnoticias24',
  '57x2h0JxxCv': 'tiagolopes_04',
  hgRpDx0TM3T: 'cm_valeverde_avisos',
  GNZ44mmqXKf: 'joserinchoa',
  j76q6yCdZxW: 'ritasantos_07',
  VuS3uZ0fXX3: 'JoseCalcasCurtas',
  lbc7XfBtx3U: 'carla_rebelo',
  uJbAWg5YTQu: 'JoséMario',
  '94UGKO4O3qW': 'ritasantos_07',
  '9KaM498ewtH': 'vvnoticias24',
  k2VMRBcvjio: 'verdadeverificada',
  jyd8PegI8hW: 'drpaulorocha',
  Lqxk3LLbGLN: 'harshadmehta17',
  ThYUeIaErDV: 'miguelferraz_vv',
  '2GXiGZc8f6u': 'miguelferraz_vv',
  vkcnzx38t0a: 'maria_silva8812',
  msE7PeGG2ck: 'pedrocosta_4471',
  GZvRJLiapVk: 'ana_ferreira3390',
  cyvuqgR2mSZ: 'ruisantos_7720',
  '5iQI2X95qtC': 'ZeCinto',
};

// Commenters named in the challenge answers.
const EXTRA_AVATARS = ['adventurer77'];

// Screenshots and logo reused from the README. The Settings screenshots
// (docs/assets/img/settings-en.jpg and settings-pt.jpg) are not built here:
// they were captured from the app in each language and are kept as they are.
const STATIC_IMAGES = ['logo.png', 'demo_thumbnail.png', 'project_limits.png'];

fs.mkdirSync(path.join(out, 'posts'), { recursive: true });
fs.mkdirSync(path.join(out, 'avatars'), { recursive: true });
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

for (const id of Object.keys(POSTS)) {
  await sharp(path.join(uploads, 'post_images', `${id}.png`))
    .resize(720, 720, { fit: 'inside' })
    .jpeg({ quality: 74, mozjpeg: true })
    .toFile(path.join(out, 'posts', `${id}.jpg`));
}

for (const userId of new Set([...Object.values(POSTS), ...EXTRA_AVATARS])) {
  await sharp(path.join(uploads, 'thumbnails', 'profile_pictures', `${userId}-thumbnail.png`))
    .resize(96, 96, { fit: 'cover' })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(out, 'avatars', `${userId}.jpg`));
}

for (const name of STATIC_IMAGES) {
  const src = path.join(root, 'public', 'images', name);
  if (name === 'logo.png') {
    await sharp(src)
      .resize(256, 256, { fit: 'inside' })
      .png()
      .toFile(path.join(out, 'img', name));
  } else {
    const base = path.parse(name).name;
    await sharp(src)
      .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toFile(path.join(out, 'img', `${base}.jpg`));
  }
}

for (const font of ['inter-latin.woff2', 'inter-latin-ext.woff2']) {
  fs.copyFileSync(path.join(root, 'public', 'fonts', font), path.join(out, 'fonts', font));
}

console.log(`Site assets written to ${path.relative(root, out)}`);
