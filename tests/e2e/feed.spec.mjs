import { expect, test } from '@playwright/test';

test('the feed shows the latest posts and opens one with its comments', async ({ page, request }) => {
  const { posts } = await (await request.get('/posts')).json();

  await page.goto('/');
  await expect(page).toHaveURL(/\/latest_posts\.html$/);
  await expect(page.getByRole('heading', { name: 'Latest Posts' })).toBeVisible();

  const cards = page.locator('.post-frame');
  await expect(cards).toHaveCount(posts.length);

  await cards.first().getByRole('button', { name: 'View Post' }).click();
  await expect(page).toHaveURL(`/post.html?id=${posts[0].id}`);
  await expect(page.locator('.post-text')).toBeVisible();
  await expect(page.locator('.post-details h3')).toHaveText(posts[0].userId);
  await expect(page.getByRole('heading', { name: 'Comments:' })).toBeVisible();
});

test('a link to a post that does not exist shows the 404 page', async ({ page }) => {
  await page.goto('/post.html?id=does-not-exist');
  await expect(page).toHaveURL(/\/404\.html$/);
});
