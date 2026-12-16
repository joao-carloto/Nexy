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

## How the tests run

Both suites start the **real server** (`server/app.mjs`) as a separate process, so they test the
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

### API tests: `npm run test:api`

`node:test` (built into Node, no extra dependency) and `fetch`. Each file starts its own server, so
files run in parallel without sharing state. About 10 seconds.

| File                                                               | Covers                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [feed.test.mjs](tests/api/feed.test.mjs)                           | Feed order and limit, search, single post with comments, 404s, random user and bot list never exposing the placeholder account, AI status                                                                                                   |
| [comments.test.mjs](tests/api/comments.test.mjs)                   | Saving a comment, HTML escaping (XSS), unknown post                                                                                                                                                                                         |
| [admin.test.mjs](tests/api/admin.test.mjs)                         | Login, cookie flags, tampered and expired session tokens (an expired token is signed correctly, to test expiry alone), protected pages, deleting posts and bots (content is reassigned, not orphaned)                                       |
| [ai-not-configured.test.mjs](tests/api/ai-not-configured.test.mjs) | Every AI route answers `503 ai_not_configured` with no key, and writes nothing first                                                                                                                                                        |
| [ai-generation.test.mjs](tests/api/ai-generation.test.mjs)         | Generating a bot post with image and comments, models and cost settings, prompt contents (topic, European Portuguese), bot replies that keep the same opponent and remember the thread, escaping of model output, failure of the OpenAI API |

### Browser tests: `npm run test:e2e`

Playwright with Chromium, against one server shared by all tests (run one at a time). About 20
seconds. Traces and screenshots are kept for failed tests; in CI the HTML report is uploaded as an
artifact.

| File                                             | Covers                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| [feed.spec.mjs](tests/e2e/feed.spec.mjs)         | Feed shows the posts, opening a post, unknown post link                       |
| [comments.spec.mjs](tests/e2e/comments.spec.mjs) | A student comment gets a bot reply naming the student; the bot comment button |
| [bot-post.spec.mjs](tests/e2e/bot-post.spec.mjs) | A teacher generates a fake-news post and lands on it; it tops the feed        |
| [admin.spec.mjs](tests/e2e/admin.spec.mjs)       | Post management needs the password; deleting a post through the page          |
| [language.spec.mjs](tests/e2e/language.spec.mjs) | Switching to Portuguese and keeping it after a reload                         |

## Bugs found by the tests

Each one stays covered by a regression test.

- **The feed's "View Post" buttons stayed in English in Portuguese** (fixed;
  [language.spec.mjs](tests/e2e/language.spec.mjs)). `public/js/latest_posts.js` wrote the labels
  once, when the posts arrived: switching language left them unchanged, and the posts usually
  arrive before the lazy-loaded `pt.json`, so they fell back to English even when the feed opened in
  Portuguese. The buttons now carry `data-i18n`, so the translation module updates them like the
  rest of the page.

A bug that can't be fixed straight away can be kept as a test marked `test.fail()`: it passes while
the bug exists and fails once it's fixed, as a reminder to remove the marker.

## Not covered (yet), and why

- **The Electron shell** (setup wizard, Settings, menus, classroom mode's LAN binding). Playwright
  can drive Electron, but these flows need a packaged-app setup; for now they're tested by hand.
- **Real model output quality.** Whether the generated posts are good teaching material can't be
  asserted automatically; it's reviewed by hand (see `content-review.md`). The tests check what is
  sent to the model, not what a real model writes back.
- **Human posts with an uploaded image** and **bot creation** with AI: they need multipart uploads
  and image editing; next on the list.
- **Rate limits**: the windows are 15 minutes; testing them needs a configurable window.
- **The website** (`docs/`): links, the "Spot the fake" challenge and accessibility checks are a
  good next step for Playwright.

## Writing a new test

- API: copy the `before`/`after` pattern from an existing file; use `startNexy()` for a server with
  no AI or `startNexy({ openaiBaseURL: mock.url })` with `startMockOpenAI()` for AI routes.
  `mock.setTextReply(fn)` controls what the "model" answers; `mock.requests` shows what was asked.
- Browser: tests share one server, so don't depend on what other tests created; read the current
  state through the `request` fixture (as the existing tests do) instead of hard-coding counts.
