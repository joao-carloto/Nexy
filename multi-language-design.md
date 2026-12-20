# Multi-language design: content languages, language packs, translation

Status: Phases 1 and 2 built on 2026-12-20, not released yet; the pt-PT sample content still has to be written. Phases 2b and 3 are still proposals. Where the built phases differ from the original plan, the sections below describe what was built.

## Goals

- Students see posts in the languages their teacher chooses: some classes want a realistic mix of their own language and English, others want their own language only.
- Changing the UI language never changes which posts are shown.
- Sample content comes in packs, one per language, that can be added or removed after installing. EN and pt-PT are the only packs to write now, but adding a language later must not need a schema change.
- Installs keep working: few Store installs exist, but updates must migrate cleanly anyway.
- Optional AI translation of posts. It is unavailable without an AI key.

Out of scope for now: content for languages other than EN and pt-PT, Brazilian Portuguese, right-to-left languages.

## Starting point (0.0.10, before Phase 1)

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

Built in Phase 2. A pack is content to import, not a database to copy. Each one is a folder under `resources/packs/<packId>/`, shipped with the app (`extraResources`):

```
pt-PT-core/
  manifest.json   { formatVersion: 1, packId, language, version, title: { en, pt }, builtAt, counts }
  users.json      bots that wrote or commented on the pack's posts
  posts.json      every post in the pack's language
  comments.json   their comments, oldest first
  uploads/        post_images/…  profile_pictures/…  thumbnails/…  (same layout as the data folder)
```

Bots are heavily shared across languages: most comment on both English and Portuguese posts. So a bot goes into every pack whose posts it wrote or commented on, and packs don't own bots.

**Building:** `npm run build:packs` (`scripts/build-packs.mjs`, after `check:seed`) builds every pack listed in `packs/packs.json` (tracked: `packId`, `language`, `version`, `title`, and `includeUnusedUsers` to put bots with no posts or comments in that pack). The authoring database `server/data/nexyDB.sqlite` stays the single source for every language. Images are recompressed and marked as AI-generated as before. The build fails if any post is in a language with no pack, so nothing silently goes missing.

**Import** (`importPack` in `server/packs.mjs`):

1. Check the manifest (`formatVersion`, a known language).
2. Copy the images the data folder doesn't have yet (never overwriting).
3. In one transaction: `INSERT OR IGNORE` bots and posts by their fixed IDs, posts marked with `packId`. Comments get new IDs from SQLite, and only for posts inserted in this run. Importing twice adds nothing, and comment IDs never collide with the class's.
4. Record the pack in `installed_packs`.

**Sample posts the teacher deleted** are remembered in `removed_pack_posts` (filled by `DELETE /posts/:id` for posts with a `packId`). This replaced the planned per-version bookkeeping: there is nothing to track per post when authoring.

**Top-up at every launch** (`electron/seed.cjs`): every installed pack is imported again, adding only posts that are missing and weren't deleted, and only the bots those new posts need, so a deleted bot doesn't come back by itself. A newer app version therefore brings its new sample posts. Edits to posts already shipped are not applied to installs. `version` is informational: shown and recorded, not compared.

**Remove a pack** (`removePack`): delete its posts with all their comments (students' comments on them included) and images, then its bots that nothing uses any more: no post, no comment, and not listed by another installed pack. Content the class created has no `packId` and is never touched.

**First run:** the wizard's language screen picks the main sample posts; the welcome screen offers every other pack as an "Also add" checkbox, ticked by default for English. The choice is saved as `config.installPacks`. Seeding builds a schema-only `nexyDB.sqlite.partial`, imports the chosen packs, sets the visible languages to theirs (main first), then renames it into place.

**Installs from before packs** (the old single demo world): after migration 2, `adoptExistingContent` matches their sample posts to the packs by ID, records those packs as installed, and counts sample posts no longer there as deleted by the teacher. It runs once.

**Teacher > Settings > Sample content** (a section of the Settings window rather than a separate menu item): one row per bundled pack, with how many of its posts are in Nexy and Add or Remove. Adding brings back posts deleted before and makes the pack's language visible. Removing asks first and says how many posts go, and that students' comments on them go too.

### 7. Distributing packs

| Stage | How |
|---|---|
| Now (EN, pt-PT), built | Both packs ship inside the Store package (about 19 MB together; shared bots' pictures are in both). No download code. |
| 3+ languages | `docs/packs/index.json` on the GitHub Pages site lists each pack: `packId`, language, version, size, sha256, URL of a zip on GitHub Releases. The app downloads and checks the sha256, then imports. |
| Later | Settings > Sample content > Import from file…, for school networks that block downloads. |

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

**Migration 2 (Phase 2, built)**

```sql
ALTER TABLE posts ADD COLUMN packId TEXT;
CREATE INDEX idx_posts_packId ON posts(packId);
CREATE TABLE installed_packs (packId TEXT PRIMARY KEY, language TEXT NOT NULL,
                              version INTEGER NOT NULL, installedAt TEXT NOT NULL);
CREATE TABLE removed_pack_posts (packId TEXT NOT NULL, postId TEXT NOT NULL,
                                 removedAt TEXT NOT NULL, PRIMARY KEY (packId, postId));
```

No `users.packId`: bots belong to several packs, so which bots a pack has is read from its `users.json`. The desktop app then matches existing sample posts to packs (`adoptExistingContent`, see section 6). It runs the schema update itself before the server starts, so that step has the new tables.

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
| 2 (built, except content) | Migration 2; pack format, `build-packs.mjs`, importer and remover, first-run seeding through packs, wizard choice, Settings > Sample content, `en-core` and `pt-PT-core` bundled; review the 9 PT posts for pt-PT; write the pt-PT content |
| 2b | Migration 3; translate button |
| 3 | Online pack index and download, once there are 3+ languages |

Phase 1 is useful on its own, and later phases build on it without rework.

## Tests to add

Phase 1's tests are in `tests/unit/languages.test.mjs`, `tests/api/content-languages.test.mjs` and `tests/e2e/admin.spec.mjs`; Phase 2's in `tests/unit/packs.test.mjs` and `tests/api/admin.test.mjs` (see TESTING.md). Still to add:

- Translate: 503 without a key, button hidden without a key, the second request comes from the saved copy.

## Open questions

- Should students also be able to pick, for themselves, from the languages the teacher enabled? Suggested: no for now, since one feed for the whole class keeps classroom discussion simple.
- Website (`docs/`): describe content languages and sample packs once Phase 2 ships.
