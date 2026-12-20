// The languages Nexy's content (posts, comments) can be written in, and how the
// teacher's choice of visible languages is kept. See multi-language-design.md.
//
// Content languages are not UI languages. The UI language is per person and
// only changes labels; the content languages are one setting for the whole
// class, saved in the database, and decide which posts appear and which
// languages new AI posts may be written in.
//
// Codes are lowercase BCP 47 with a region where it matters (`pt-PT`, so a
// future `pt-BR` stays separate).

// The order here is the order the teacher sees the checkboxes in.
export const LANGUAGES = {
  en: {
    name: 'English',
    uiLocale: 'en',
    instruction: ' Respond only in English.',
  },
  'pt-PT': {
    name: 'Português (Portugal)',
    uiLocale: 'pt',
    // The target audience is Portugal, and the model drifts to Brazilian
    // Portuguese unless told otherwise. Flag emojis show as plain letters on
    // Windows, so they are asked away here and stripped in code too.
    instruction:
      ' Respond only in European Portuguese (Portugal Portuguese, not Brazilian Portuguese). Do not use flag emojis.',
  },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES);
export const DEFAULT_LANGUAGE = 'en';
export const SETTINGS_KEY = 'contentLanguages';

// Accepts the codes stored before content languages existed ('EN', 'PT'), UI
// locales ('pt') and any letter case. Returns a known code, or null. 'pt-BR'
// is deliberately not mapped to 'pt-PT'.
export function normalizeLanguage(code) {
  if (typeof code !== 'string') return null;
  const lower = code.trim().toLowerCase();
  if (lower === 'en' || lower.startsWith('en-')) return 'en';
  if (lower === 'pt' || lower === 'pt-pt') return 'pt-PT';
  return null;
}

// The content language that matches a UI locale ('en' | 'pt').
export function languageForUiLocale(locale) {
  return normalizeLanguage(locale) || DEFAULT_LANGUAGE;
}

// The sentence appended to a prompt to make the model write in this language.
export function languageInstruction(code) {
  const language = LANGUAGES[normalizeLanguage(code) || DEFAULT_LANGUAGE];
  return language.instruction;
}

// Cleans a list from a request or from the database: known codes only, no
// duplicates, order kept (the first is the class's main language). Returns an
// empty array when nothing valid is left; callers decide what that means.
export function cleanLanguageList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const code = normalizeLanguage(item);
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

// --- The teacher's setting, cached in memory ---
//
// Loaded once at startup by ensureSchema (server/db_schema.mjs), before any
// route runs, and updated by saveContentLanguages. Every module in the server
// process reads the same cached list, whichever SQLite connection it uses.
let enabledLanguages = [...LANGUAGE_CODES];

export function getContentLanguages() {
  return [...enabledLanguages];
}

export function setCachedContentLanguages(list) {
  const clean = cleanLanguageList(list);
  enabledLanguages = clean.length > 0 ? clean : [...LANGUAGE_CODES];
}

export function isLanguageEnabled(code) {
  return enabledLanguages.includes(normalizeLanguage(code));
}

// Which language new content is written in: the wanted one if the teacher
// enabled it, otherwise the class's main language. A new post is never saved
// in a language that would hide it the moment it is made.
export function resolveGenerationLanguage(wanted) {
  const code = normalizeLanguage(wanted);
  return code && enabledLanguages.includes(code) ? code : enabledLanguages[0];
}

// Saves the teacher's choice on the given connection and updates the cache.
// Rejects an empty or unknown-only list: at least one language must stay on.
// Languages that stay enabled keep their place, so the main language only
// changes when the teacher turns it off.
export function saveContentLanguages(db, list) {
  const requested = cleanLanguageList(list);
  if (requested.length === 0) {
    return Promise.reject(Object.assign(new Error('At least one language must be enabled.'), { status: 400 }));
  }
  const next = [
    ...enabledLanguages.filter((code) => requested.includes(code)),
    ...requested.filter((code) => !enabledLanguages.includes(code)),
  ];
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [SETTINGS_KEY, JSON.stringify(next)],
      (err) => {
        if (err) return reject(err);
        enabledLanguages = next;
        resolve(getContentLanguages());
      }
    );
  });
}

// Everything the teacher's checkboxes need: each known language with its
// name, whether it is on, and how many posts it has.
export function describeContentLanguages(db) {
  return new Promise((resolve, reject) => {
    db.all('SELECT languageCode, COUNT(*) AS n FROM posts GROUP BY languageCode', [], (err, rows) => {
      if (err) return reject(err);
      const counts = Object.fromEntries((rows || []).map((r) => [r.languageCode, r.n]));
      resolve({
        enabled: getContentLanguages(),
        languages: LANGUAGE_CODES.map((code) => ({
          code,
          name: LANGUAGES[code].name,
          enabled: enabledLanguages.includes(code),
          postCount: counts[code] || 0,
        })),
      });
    });
  });
}
