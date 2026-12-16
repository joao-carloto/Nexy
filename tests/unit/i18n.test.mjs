// The app's interface strings (public/i18n/*.json): every language must have
// the same keys, no empty texts, and every key a page uses must exist.
// Static checks on the files: no server needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../support/nexy-server.mjs';

const I18N_DIR = path.join(REPO_ROOT, 'public', 'i18n');
const LANGUAGES = fs
  .readdirSync(I18N_DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => path.basename(f, '.json'));

const strings = Object.fromEntries(
  LANGUAGES.map((lang) => [lang, flatten(JSON.parse(fs.readFileSync(path.join(I18N_DIR, `${lang}.json`), 'utf8')))])
);

// { a: { b: 'x' } } -> { 'a.b': 'x' }
function flatten(object, prefix = '') {
  return Object.entries(object).reduce((flat, [key, value]) => {
    if (value && typeof value === 'object') return { ...flat, ...flatten(value, `${prefix}${key}.`) };
    return { ...flat, [`${prefix}${key}`]: value };
  }, {});
}

// Keys the pages reference: data-i18n* attributes in the HTML and in markup
// built by the scripts, and t('key', ...) calls. Keys built at runtime (such as
// ai_availability.js's `aiSetup.${key}`) can't be found this way and are skipped.
function keysUsedByPages() {
  const used = new Map();
  for (const dir of ['html', 'js']) {
    const folder = path.join(REPO_ROOT, 'public', dir);
    for (const file of fs.readdirSync(folder)) {
      const source = fs.readFileSync(path.join(folder, file), 'utf8');
      const patterns = [/data-i18n(?:-[a-z-]+)?="([^"$]+)"/g, /\bt\(\s*'([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)'/g];
      for (const pattern of patterns) {
        for (const [, key] of source.matchAll(pattern)) {
          if (!used.has(key)) used.set(key, `public/${dir}/${file}`);
        }
      }
    }
  }
  return used;
}

test('there is an English and a Portuguese file', () => {
  assert.ok(LANGUAGES.includes('en'));
  assert.ok(LANGUAGES.includes('pt'));
});

for (const lang of LANGUAGES.filter((l) => l !== 'en')) {
  test(`${lang}.json has exactly the same keys as en.json`, () => {
    const en = Object.keys(strings.en);
    const other = Object.keys(strings[lang]);
    assert.deepEqual(
      en.filter((k) => !(k in strings[lang])),
      [],
      `keys missing in ${lang}.json`
    );
    assert.deepEqual(
      other.filter((k) => !(k in strings.en)),
      [],
      `keys in ${lang}.json that en.json doesn't have`
    );
  });
}

for (const lang of LANGUAGES) {
  test(`${lang}.json has no empty or non-text values`, () => {
    const bad = Object.entries(strings[lang]).filter(([, v]) => typeof v !== 'string' || v.trim() === '');
    assert.deepEqual(bad, []);
  });
}

test('every translation key used by a page exists in en.json', () => {
  const used = keysUsedByPages();
  assert.ok(used.size > 50, `found only ${used.size} keys: is the search still matching the pages?`);
  const missing = [...used].filter(([key]) => !(key in strings.en)).map(([key, file]) => `${key} (${file})`);
  assert.deepEqual(missing, []);
});
