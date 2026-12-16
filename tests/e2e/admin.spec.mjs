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
