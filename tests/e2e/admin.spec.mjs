import { expect, test } from '@playwright/test';
import { TEST_ADMIN_PASSWORD } from '../support/nexy-server.mjs';

test('post management asks for the teacher password, then lets the teacher delete a post', async ({
  page,
  request,
}) => {
  await page.goto('/manage_posts.html');
  await expect(page).toHaveURL(/\/login\.html$/);

  await page.locator('#password').fill('not-the-password');
  await page.getByRole('button', { name: 'LOGIN' }).click();
  await expect(page.locator('#errorMsg')).toHaveText('Invalid password');

  await page.locator('#password').fill(TEST_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'LOGIN' }).click();
  await expect(page).toHaveURL(/\/manage_posts\.html$/);

  const { posts } = await (await request.get('/posts?limit=1000')).json();
  const cards = page.locator('.post-thumbnail');
  await expect(cards).toHaveCount(posts.length);

  page.once('dialog', (dialog) => dialog.accept());
  await cards.first().getByRole('button', { name: 'Delete' }).click();

  await expect(cards).toHaveCount(posts.length - 1);
  expect((await request.get(`/posts/${posts[0].id}`)).status()).toBe(404);
});

test('in post management, clicking a thumbnail opens that post', async ({ page }) => {
  const login = await page.request.post('/login', { data: { password: TEST_ADMIN_PASSWORD } });
  expect(login.ok()).toBe(true);
  await page.goto('/manage_posts.html');

  const firstCard = page.locator('.post-thumbnail').first();
  const href = await firstCard.getByRole('link', { name: 'Open post' }).getAttribute('href');
  const postId = new URL(href, page.url()).searchParams.get('id');
  await firstCard.getByRole('link', { name: 'Open post' }).click();

  await expect(page).toHaveURL(new RegExp(`/post\\.html\\?id=${postId}$`));
  await expect(page.locator('.post-text')).toBeVisible();
});

test('on a post, only a logged-in teacher sees a Delete button on each comment, and it removes that comment', async ({
  page,
}) => {
  const { posts } = await (await page.request.get('/posts?limit=1000')).json();
  let postId;
  for (const { id } of posts) {
    const { comments } = await (await page.request.get(`/posts/${id}`)).json();
    if (comments.length >= 2) {
      postId = id;
      break;
    }
  }
  expect(postId, 'the seed has a post with at least two comments').toBeTruthy();

  const comments = page.locator('.comment');
  await page.goto(`/post.html?id=${postId}`);
  await expect(comments.first()).toBeVisible();
  await expect(page.locator('.delete-comment-button')).toHaveCount(0);

  // page.request shares the browser's cookies, so this logs the page in.
  const login = await page.request.post('/login', { data: { password: TEST_ADMIN_PASSWORD } });
  expect(login.ok()).toBe(true);

  await page.reload();
  const before = await comments.count();
  await expect(page.locator('.delete-comment-button')).toHaveCount(before);
  const firstText = await comments.first().locator('.comment-text').textContent();

  page.once('dialog', (dialog) => dialog.accept());
  await comments.first().getByRole('button', { name: 'Delete' }).click();

  await expect(comments).toHaveCount(before - 1);
  await expect(page.locator('.post-text')).toBeVisible();
  await expect(comments.locator('.comment-text', { hasText: firstText })).toHaveCount(0);
});

test('post management shows every post with its language, marks hidden ones, and filters by language', async ({
  page,
}) => {
  const login = await page.request.post('/login', { data: { password: TEST_ADMIN_PASSWORD } });
  expect(login.ok()).toBe(true);
  const setLanguages = (enabled) => page.request.put('/settings/content-languages', { data: { enabled } });

  const { posts } = await (await page.request.get('/posts?limit=1000&allLanguages=1')).json();
  const ptCount = posts.filter((p) => p.languageCode === 'pt-PT').length;
  expect(ptCount).toBeGreaterThan(0);

  // Students only see English now; the teacher still sees everything.
  expect((await setLanguages(['en'])).ok()).toBe(true);
  try {
    await page.goto('/manage_posts.html');
    const cards = page.locator('.post-thumbnail');
    await expect(cards).toHaveCount(posts.length);
    await expect(page.locator('.language-badge.hidden-language')).toHaveCount(ptCount);
    await expect(page.locator('.language-badge.hidden-language').first()).toContainText('PT');
    await expect(page.locator('.language-badge.hidden-language').first()).toContainText('Hidden from students');

    await page.getByLabel('Post language').selectOption('pt-PT');
    await expect(cards).toHaveCount(ptCount);
    await page.getByLabel('Post language').selectOption('');
    await expect(cards).toHaveCount(posts.length);
  } finally {
    await setLanguages(['en', 'pt-PT']);
  }
});
