# Multi-language design: content languages, language packs, translation

Status: Phase 1 built on 2026-12-20, not released yet. Phases 2, 2b and 3 are still proposals. Where Phase 1 differs from the original plan, the sections below describe what was built.

## Goals

- Students see posts in the languages their teacher chooses: some classes want a realistic mix of their own language and English, others want their own language only.
- Changing the UI language never changes which posts are shown.
- Sample content comes in packs, one per language, that can be added or removed after installing. EN and pt-PT are the only packs to write now, but adding a language later must not need a schema change.
- Installs keep working: few Store installs exist, but updates must migrate cleanly anyway.
- Optional AI translation of posts. It is unavailable without an AI key.

Out of scope for now: content for languages other than EN and pt-PT, Brazilian Portuguese, right-to-left languages.

## Current state (as of 0.0.10)

- `posts.languageCode` (`'EN'` / `'PT'`) is saved on every post. Only the AI reads it, to write comments and replies in the post's language (`server/app.mjs`, `/human_comment` and `/generate-comment`). `GET /posts` shows all posts whatever their language.
- New bot and human posts are generated in the UI language of whoever creates them (`locale` sent from `public/js/new_bot_post.js` and `new_human_post.js`). PsyOp posts guess the language from the objective and target text (`looksLikePortuguese` in `server/post_creator.js`).
- `posts.countryCode` is always `'US'` for bots, so it carries no information.
- UI translations live in `public/i18n/{en,pt}.json` and are only a few KB each. `SUPPORTED_LOCALES = ['en', 'pt']` appears in both `electron/main.cjs` and `public/js/i18n.js`.
- Sample content is a whole SQLite database plus images under `resources/seed/<locale>/`, built by `scripts/build-seed.mjs`. On first run, `electron/seed.cjs` copies it once. The setup wizard only offers locales that have a seed folder, and today only `en` exists (about 14 MB).
- `seed.cjs` cannot add new seed content to an existing database: comment IDs are `AUTOINCREMENT` and could collide with comments the class created.
- `build-seed.mjs` always reads `server/data/nexyDB.sqlite`, so `SEED_LOCALE=pt` would only produce the English content again under a different folder name.
- **Finding:** the shipped `en` seed already contains 9 Portuguese posts (53 EN, 9 PT). Several sound Brazilian rather than European ("Você sabia", "Gente", "esses dias"): `TSqQbWO323k`, `jOcnfs1xnrw`, `8XrcqLLgz3b`. They need checking before they go into a pt-PT pack.

## Design

### 1. Two separate language settings

| | UI language | Content languages |
|---|---|---|
| Who sets it | Each person, on each device | The teacher, for the whole class |
| What it controls | Labels, menus, messages | Which posts appear, and which languages new AI posts can use |
| Where it is stored | `localStorage` / Electron `config.uiLocale` (unchanged) | New `settings` table in the database |
| Changing it | Any time, instantly | Teacher settings |

Content languages live in the database, not in Electron's config. In classroom mode, students' browsers talk only to the server, and a database setting takes effect without restarting the server.

### 2. Language codes

Use lowercase BCP 47 codes with a region where it matters: `en`, `pt-PT`. This keeps room for `pt-BR` later without overloading `pt`.

- One table in `server/languages.mjs` holds each language's own name and the instruction the AI needs. There is no client-side copy: pages get names from `GET /settings/content-languages`.
- The UI keeps its own codes (`en`, `pt`). The mapping from a UI locale to its default content language is `en → en`, `pt → pt-PT`.

### 3. Teacher setting: visible content languages

- Checkboxes, one per language Nexy knows (not only languages that have posts), each with its post count. Otherwise a pt-PT teacher with English-only sample content could never turn Portuguese on to generate Portuguese posts. The last ticked box can't be unticked.
- Stored as `settings.contentLanguages`: a JSON array, for example `["pt-PT","en"]`. The first entry is the class's main language. Languages that stay ticked keep their place, so the main language only changes when the teacher unticks it.
- Location: the Teacher > Settings window (`electron/wizard/settings.html`), which already holds teacher-only choices. It saves through IPC (`nexy:save-content-languages` in `electron/main.cjs`), which uses the in-process server's connection: the window has no admin session cookie. The admin-only endpoints `GET` / `PUT /settings/content-languages` serve Manage Posts and the tests.
- Default after migration: every language present in the database, so nothing disappears for existing installs.
- Default on a fresh install: the languages of the packs the teacher picked in the wizard.

### 4. Where the setting applies

| Place | Behaviour |
|---|---|
| `GET /posts` (Latest Posts, Explore, search) | `AND p.languageCode IN (…enabled)` |
| `GET /posts/:id`, `/post/:id` (direct link) | Always shown. This is a filter, not access control, and a link the teacher shares should open. |
| Manage Posts (admin) | Shows every post, with a language badge ("PT · Hidden from students" when hidden) and a "Post language" filter, so the teacher can see what is hidden. Uses `GET /posts?allLanguages=1[&language=<code>]`, which only admins may use; for anyone else the flag is ignored. |
| `/random-user` (navbar, Random Bot) | Only bots with at least one visible post, or with no posts at all (newly created bots). |
| Manage Bots | All bots (admin view). |

### 5. Which language new content is written in

- **Bot and human posts:** the creator's UI language mapped to a content language (`pt → pt-PT`), if that language is enabled. Otherwise the class's main language. Never create a post that would be hidden as soon as it is made.
- **PsyOp posts:** keep detecting the language from the text. If the detected language is not enabled, fall back to the main language.
- **Comments and replies:** follow the post's language, as now.
- Save the language actually used to `languageCode`. Drop the hard-coded `countryCode: 'US'`: new posts save `NULL`. Existing country codes are left as they are, and the field isn't shown anywhere.
- PsyOps now always get an explicit language instruction. Before, English input got none, so the model wrote in whatever language it guessed from the input.

### 6. Language packs

A pack is content to import, not a database to copy:

```
pack-<language>-<name>/            e.g. pack-pt-PT-core
  manifest.json
  users.json
  posts.json
  comments.json
  uploads/
    post_images/…  profile_pictures/…  thumbnails/…
```

`manifest.json`:

```json
{
  "packId": "pt-PT-core",
  "language": "pt-PT",
  "version": 1,
  "minAppVersion": "0.1.0",
  "title": { "en": "Portuguese sample posts", "pt": "Publicações de exemplo em português" },
  "files": 120,
  "sizeBytes": 7300000
}
```

**Import** (new `server/packs.mjs`, called from Electron at startup and from the teacher's menu):

1. Validate the manifest (language known, `minAppVersion` met, file list complete).
2. Copy images; a file that already exists is skipped, as `copyDirRecursive` does now.
3. In one transaction: `INSERT OR IGNORE` users and posts by their fixed IDs, setting `packId`. Insert comments without their ID so SQLite assigns new ones, and only for posts inserted in this run. Re-importing the same pack therefore adds nothing twice, and comment IDs never collide.
4. Record the pack in an `installed_packs` table (`packId`, `language`, `version`, `installedAt`).

**Remove a pack:** delete its posts (with their comments and images), then delete its users that have no posts left. Content the class created is never touched, because it has no `packId`.

**Updating a pack** (newer `version`): import again; only new posts are added. Changing or deleting posts that already shipped is not supported. That keeps the process predictable and matches what `seed.cjs` promises today ("nothing is silently overwritten").

**Building packs:** replace `scripts/build-seed.mjs` with `scripts/build-pack.mjs --language pt-PT`. It keeps the authoring database `server/data/nexyDB.sqlite` as the single source for every language, and filters by `languageCode` plus the users those posts reference. Image recompression and AI-provenance marking stay exactly as now. A bot that posts in two languages ends up in both packs; `INSERT OR IGNORE` handles that.

**First run:** the wizard asks for the class's main language and whether to add the English sample posts too (ticked by default for non-English choices). Seeding becomes: create an empty database with the schema, then import the chosen packs. `seed.cjs`'s `.partial` rename safety is kept: import into `nexyDB.sqlite.partial`, then rename it.

**Teacher menu:** Teacher > Sample content… lists installed and available packs, with Add and Remove. Removing asks for confirmation and says how many posts will go.

### 7. Distributing packs

| Stage | How |
|---|---|
| Now (EN, pt-PT) | Ship both packs inside the Store package (about 25–30 MB). No download code. |
| 3+ languages | `docs/packs/index.json` on the GitHub Pages site lists each pack: `packId`, language, version, size, sha256, URL of a zip on GitHub Releases. The app downloads and checks the sha256, then imports. |
| Always | Teacher > Sample content > Import from file…, for school networks that block downloads. |

Downloads are content only, never code, which Store policy allows. UI translations stay bundled in the app because they are tiny. A new UI language is shipped as an app update.

### 8. Translate button (AI)

Decided: it uses the OpenAI key Nexy already has, and **without a key it is fully blocked**.

- `POST /posts/:id/translate { target }`, behind `requireAI` (returns the usual `503 ai_not_configured`).
- Shown only when the post's language differs from the reader's UI language, and only when `/ai/status` reports a key (`public/js/ai_availability.js`). With no key: no button and no saved translations shown, no partial mode.
- Saved in `post_translations (postId, language, text, createdAt)`, so each post is translated at most once per language, and the rest of the class gets the saved copy instantly. Deleted with the post.
- Labelled in the UI: "Translated automatically. It may be inaccurate." This is a teaching point about machine translation changing tone or meaning.
- Packs do not include translations, since they could not be shown without a key anyway.
- Cost: text only, roughly $0.0001–0.0002 per translation (the measured ~$0.0072 per post is 98% the image).
- Comments are not translated in the first version.

### 9. Schema changes and migration

Built in Phase 1: `server/db_schema.mjs`, run once at startup from `server/paths.mjs` before the server's connections open. It creates the tables (moved out of `app.mjs`) and runs ordered migrations keyed on `PRAGMA user_version`, each in a transaction. Before the first migration runs on a database that has posts, it saves a copy with `VACUUM INTO` as `nexyDB.sqlite.bak-v<old version>`. A failed migration is rolled back and stops the server, because new code on the old schema would show an empty feed.

Each migration only adds what its phase uses:

**Migration 1 (Phase 1, built)**

```sql
UPDATE posts SET languageCode = 'en'    WHERE languageCode IS NULL OR UPPER(languageCode) = 'EN';
UPDATE posts SET languageCode = 'pt-PT' WHERE UPPER(languageCode) IN ('PT', 'PT-PT');
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings (key, value) VALUES ('contentLanguages', /* languages present, most posts first, as JSON */);
PRAGMA user_version = 1;
```

**Migration 2 (Phase 2, planned)**

```sql
ALTER TABLE posts ADD COLUMN packId TEXT;
ALTER TABLE users ADD COLUMN packId TEXT;
CREATE TABLE installed_packs (packId TEXT PRIMARY KEY, language TEXT NOT NULL,
                              version INTEGER NOT NULL, installedAt TEXT NOT NULL);
```

Then, from code: give the posts and users whose IDs appear in the bundled seed the right `packId` (`en-core` or `pt-PT-core` by language), and record those packs in `installed_packs`. Existing installs then behave exactly like fresh ones.

**Migration 3 (Phase 2b, planned)**

```sql
CREATE TABLE post_translations (postId TEXT NOT NULL, language TEXT NOT NULL,
                                text TEXT NOT NULL, createdAt TEXT NOT NULL,
                                PRIMARY KEY (postId, language));
```

Each `ALTER TABLE ADD COLUMN` is cheap, and every new column is nullable, so no data is rewritten.

## Phases

| Phase | Contents |
|---|---|
| 1 (built) | Migration step and migration 1; language table; content-language setting, endpoint and checkboxes; feed and random-user filtering; language badge and filter in Manage Posts; generation-language rule; drop `countryCode: 'US'` |
| 2 | Migration 2; pack format, `build-pack.mjs`, importer and remover, first-run seeding through packs, wizard choice, Teacher > Sample content, `en-core` and `pt-PT-core` bundled; review the 9 PT posts for pt-PT; write the pt-PT content |
| 2b | Migration 3; translate button |
| 3 | Online pack index and download, once there are 3+ languages |

Phase 1 is useful on its own, and later phases build on it without rework.

## Tests to add

Phase 1's tests are in `tests/unit/languages.test.mjs`, `tests/api/content-languages.test.mjs` and `tests/e2e/admin.spec.mjs` (see TESTING.md). Still to add:

- Importing a pack twice adds nothing the second time; comment IDs never collide with class-made comments; removing a pack leaves class content untouched.
- Translate: 503 without a key, button hidden without a key, the second request comes from the saved copy.

## Open questions

- Should students also be able to pick, for themselves, from the languages the teacher enabled? Suggested: no for now, since one feed for the whole class keeps classroom discussion simple.
- When a pack is removed, should a pack bot's class-made posts (a student used it to post) keep the bot? Suggested: yes; only delete pack users that have no posts left.
- Website (`docs/`): describe content languages and sample packs once Phase 2 ships.
