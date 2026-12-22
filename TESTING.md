# Testing Nexy

How Nexy is tested, what the tests cover, and what they deliberately leave out.

## Goals

Nexy is used by teachers with minors, so the tests focus on the things that would hurt most in a
classroom:

1. **Students' safety:** nothing a student or the AI writes can run as code in another browser (XSS).
2. **Teacher control:** only the teacher can delete content, and the session can't be forged or
   kept forever.
3. **Cost:** AI calls use the cheap models and settings the published cost estimate is based on,
   and a failed call doesn't leave half-made content behind.
4. **Works without AI:** with no OpenAI key, the demo world works and AI features fail with a clear
   message, not a crash.
5. **The main classroom flows work in a real browser:** reading the feed, commenting and getting a
   bot reply, generating a post, managing posts, switching language.
6. **Everyone can use it:** pages meet WCAG 2.1 AA (the level schools and other public bodies in
   the EU must meet), checked automatically with axe-core.
7. **The website works:** it's where teachers find Nexy and the "Spot the fake" challenge they use
   in class.

## How the tests run

The API and browser suites start the **real server** (`server/app.mjs`) as a separate process, so they test the
same code that ships, without changing it for testability:

- **Isolated data.** Each run gets a temporary copy of the seed database, through `NEXY_USER_DATA`
  (the variable Electron uses for the same purpose). Tests can create and delete freely; the repo's
  `server/data` is never written.
- **No real OpenAI.** The server's own OpenAI SDK is pointed at a local mock
  ([tests/support/mock-openai.mjs](tests/support/mock-openai.mjs)) through `OPENAI_BASE_URL`. The
  mock answers text and image requests with fixed content and records every request, so tests can
  check what the server asked the model for. With AI "off", the key is empty and the base URL points
  at a closed port, so a bug can never reach the real API.
- **No developer secrets.** The server runs with its working directory in the temp folder, so
  `dotenv` doesn't load the developer's `.env`.

Helpers: [tests/support/nexy-server.mjs](tests/support/nexy-server.mjs) starts and stops a server;
[tests/support/e2e-server.mjs](tests/support/e2e-server.mjs) wires the server and the mock for
Playwright.

## Suites

### Unit tests: `npm run test:unit`

Checks that need no server, in under a second.

| File                                                | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [i18n.test.mjs](tests/unit/i18n.test.mjs)           | `en.json` and `pt.json` have exactly the same keys and no empty values; every key the pages use (`data-i18n` attributes and `t('…')` calls in `public/html` and `public/js`) exists, so no label falls back to its English default                                                                                                                                                                                                                                                                                             |
| [languages.test.mjs](tests/unit/languages.test.mjs) | Content language codes (old `EN`/`PT` codes, UI locales, `pt-BR` kept apart), prompt instructions, the language chosen for new content; the database update at startup on throwaway databases: an empty database, a version 0 database (codes converted, main language, backup kept, safe to run twice), and a failed update rolled back                                                                                                                                                                                       |
| [packs.test.mjs](tests/unit/packs.test.mjs)         | Sample content packs on small hand-made packs: unreadable packs refused; adding a pack (posts, comments, bots, images, marked with the pack); adding twice adds nothing; pack comments never colliding with the class's; top-ups skipping sample posts and bots the teacher deleted, and adding the pack again restoring them; removing a pack keeping the class's work and shared bots; matching an install from before packs; the first launch building the database from the wizard's choice, and later launches topping up |

### API tests: `npm run test:api`

`node:test` (built into Node, no extra dependency) and `fetch`. Each file starts its own server, so
files run in parallel without sharing state. About 10 seconds.

| File                                                               | Covers                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [feed.test.mjs](tests/api/feed.test.mjs)                           | Feed order and limit, search, single post with comments, 404s, random user and bot list never exposing the placeholder account, AI status                                                                                                                                                                     |
| [comments.test.mjs](tests/api/comments.test.mjs)                   | Saving a comment, HTML escaping (XSS), unknown post                                                                                                                                                                                                                                                           |
| [admin.test.mjs](tests/api/admin.test.mjs)                         | Login, cookie flags, tampered and expired session tokens (an expired token is signed correctly, to test expiry alone), protected pages, deleting posts and bots (content is reassigned, not orphaned), a deleted sample post remembered so top-ups never bring it back                                        |
| [ai-not-configured.test.mjs](tests/api/ai-not-configured.test.mjs) | Every AI route answers `503 ai_not_configured` with no key, and writes nothing first                                                                                                                                                                                                                          |
| [ai-generation.test.mjs](tests/api/ai-generation.test.mjs)         | Generating a bot post with image and comments, models and cost settings, prompt contents (topic, European Portuguese), bot replies that keep the same opponent and remember the thread, escaping of model output, failure of the OpenAI API                                                                   |
| [human-post.test.mjs](tests/api/human-post.test.mjs)               | A student post with an uploaded photo: the image-edit model and settings, the photo sent to the model, AI-provenance metadata on the image and thumbnail, escaping of the rewritten text, rejected files (wrong type, disguised type, over 8 MB), and the uploaded file never left behind when the post fails |
| [content-languages.test.mjs](tests/api/content-languages.test.mjs) | The database update on the seed (new language codes, backup), the teacher's visible languages (admin only, never empty), the feed and search filtered by them, direct links still opening, the teacher's all-languages view, Random Bot, and the language new bot posts, PsyOps and comments are written in   |

### Browser tests: `npm run test:e2e`

Playwright with Chromium, in two projects: `app` (`tests/e2e`, against one Nexy server shared by
all tests, run one at a time) and `website` (`tests/website`, the files in `docs/` served locally by
[tests/support/website-server.mjs](tests/support/website-server.mjs), with every request outside it
blocked). About 1.5 minutes. Traces and screenshots are kept for failed tests; in CI the HTML report
is uploaded as an artifact. Run one project with `npx playwright test --project website`.

Accessibility checks use axe-core through [tests/support/axe.mjs](tests/support/axe.mjs), which
reports each problem once with the number of elements that have it, instead of a line per element.

| File                                                                   | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [feed.spec.mjs](tests/e2e/feed.spec.mjs)                               | Feed shows the posts, opening a post, unknown post link                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| [comments.spec.mjs](tests/e2e/comments.spec.mjs)                       | A student comment gets a bot reply naming the student; the bot comment button                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [bot-post.spec.mjs](tests/e2e/bot-post.spec.mjs)                       | A teacher generates a fake-news post and lands on it; it tops the feed                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [admin.spec.mjs](tests/e2e/admin.spec.mjs)                             | Post management needs the password; deleting a post through the page; every post shown with its language, hidden ones marked, the language filter                                                                                                                                                                                                                                                                                                                                                                   |
| [language.spec.mjs](tests/e2e/language.spec.mjs)                       | Switching to Portuguese and keeping it after a reload; the feed and post pages fully translated                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [accessibility.spec.mjs](tests/e2e/accessibility.spec.mjs)             | Every student and teacher page, once its content has loaded, and the feed in Portuguese                                                                                                                                                                                                                                                                                                                                                                                                                             |
| [website/site.spec.mjs](tests/website/site.spec.mjs)                   | Both languages: no script errors or missing files, every image loads, in-page links have a target, no duplicate ids, the Store button, https links, fits a phone screen; English and Portuguese have the same sections, 20 challenges and the same images outside the challenge (each challenge uses its own language's posts); the language switch; the challenge (menu link opens it, links to a post, hint and answer only on request, Expand/Collapse all, both print buttons and the page restored afterwards) |
| [website/accessibility.spec.mjs](tests/website/accessibility.spec.mjs) | Both languages, as first shown and with every section, hint and answer open                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### Live tests with the real OpenAI API: `npm run test:live`

The other suites check what Nexy **sends** to the model; this one checks what a real model **sends
back**, with the models and settings Nexy ships with. It needs `OPENAI_API_KEY` (from the
environment or the repo's `.env`) and is skipped without it. It is not part of `npm test` or CI:
it costs about 3 US cents a run (mostly the images) and takes about a minute, so it's run by hand
after changing prompts or models.

[openai.test.mjs](tests/live/openai.test.mjs) generates an English post, a Portuguese post, a bot
reply to a student, a "Black" PsyOp and a new bot, and checks that the model didn't refuse, that the
text is in the right language, without flag emojis or long dashes, that a reply addresses the
student, that the bot's username is valid, and that every image is marked as AI-generated (C2PA or
IPTC). The generated texts are printed, for a quick read.

The language check counts very common words, so it's deliberately loose for short texts: a punchy
one-line comment may contain none of them.

## Before a Store build

The Store build workflow ([build-windows.yml](.github/workflows/build-windows.yml)) runs lint and
the unit, API and browser tests on Windows before packaging, so a package that fails them is never
built.

## Bugs found by the tests

Each one stays covered by a regression test.

- **The feed's "View Post" buttons stayed in English in Portuguese** (fixed;
  [language.spec.mjs](tests/e2e/language.spec.mjs)). `public/js/latest_posts.js` wrote the labels
  once, when the posts arrived: switching language left them unchanged, and the posts usually
  arrive before the lazy-loaded `pt.json`, so they fell back to English even when the feed opened in
  Portuguese. The buttons now carry `data-i18n`, so the translation module updates them like the
  rest of the page.

- **Stored XSS through a student's post** (fixed;
  [human-post.test.mjs](tests/api/human-post.test.mjs)). `server/post_creator.js` escaped the
  student's text _before_ sending it to the model, then saved the model's rewrite as is. The model
  can decode or rewrite the escaped HTML, so a `<img onerror=…>` could come back live and run in
  every browser that opened the post. Now the model gets the plain text and its output is escaped
  before saving, the same order as for bot posts.
- **Uploaded photos left on disk** (fixed; [human-post.test.mjs](tests/api/human-post.test.mjs)).
  When a student post was refused (empty or too long text) or OpenAI failed, the uploaded photo
  stayed in the quarantine folder (`tmp_uploads`) for good. `server/app.mjs` now deletes it before
  every answer.
- **Labels with no translation** (fixed; [i18n.test.mjs](tests/unit/i18n.test.mjs)). "Created at:",
  "Comments:" on the post page and the Delete button, confirmation and error on the post
  management page were hard-coded in English.

- **Text too light to read** (fixed; [accessibility.spec.mjs](tests/e2e/accessibility.spec.mjs),
  [website/accessibility.spec.mjs](tests/website/accessibility.spec.mjs)). Post and comment dates,
  the green and red buttons and the red @mention in bot replies were below the WCAG minimum
  contrast (4.5:1, as low as 2.84). They're now darker shades of the same colours. On the teacher
  login page the hint under the button was near-black text on the black box (contrast 1.09), so
  practically invisible.

A bug that can't be fixed straight away can be kept as a test marked `test.fail()`: it passes while
the bug exists and fails once it's fixed, as a reminder to remove the marker.

## Not covered (yet), and why

- **The Electron shell** (setup wizard, Settings, menus, classroom mode's LAN binding). Playwright
  can drive Electron, but these flows need a packaged-app setup; for now they're tested by hand.
- **Real model output quality.** The live tests check the basics (no refusal, right language,
  marked images), but whether the generated posts are good teaching material is reviewed by hand
  (see `content-review.md`).
- **Rate limits**: the windows are 15 minutes; testing them needs a configurable window.
- **Links to other sites** from the website (Store, GitHub, the feedback forms): the tests check
  they're https but don't open them, so a run never depends on other sites being up.
- **Accessibility beyond what axe can detect** (about a third of WCAG): keyboard-only use and screen
  readers still need a manual check.

## Writing a new test

- Unit: a plain `node:test` file in `tests/unit`, for checks that don't need a server.
- API: copy the `before`/`after` pattern from an existing file; use `startNexy()` for a server with
  no AI or `startNexy({ openaiBaseURL: mock.url })` with `startMockOpenAI()` for AI routes.
  `mock.setTextReply(fn)` controls what the "model" answers; `mock.requests` shows what was asked.
- Accessibility: call `expectAccessible(page)` once the content you want checked is on screen.
- Browser: tests share one server, so don't depend on what other tests created; read the current
  state through the `request` fixture (as the existing tests do) instead of hard-coding counts.
