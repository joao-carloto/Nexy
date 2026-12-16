import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { REPO_ROOT } from '../support/nexy-server.mjs';

const pt = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'public', 'i18n', 'pt.json'), 'utf8'));

test('the interface switches to Portuguese and remembers the choice', async ({ page }) => {
  await page.goto('/latest_posts.html');
  await expect(page.locator('h1')).toHaveText('Latest Posts');

  await page.locator('#language-selector').selectOption('pt');
  await expect(page.locator('h1')).toHaveText(pt.latestPosts.heading);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt');

  await page.reload();
  await expect(page.locator('h1')).toHaveText(pt.latestPosts.heading);
  await expect(page.locator('#language-selector')).toHaveValue('pt');
});

// Regression tests for a bug these tests found: the feed's "View Post" labels
// were written once, when the posts arrived, so they kept the old language
// after a switch, and usually showed English when the feed opened in
// Portuguese (the posts arrive before the lazy-loaded pt.json).
test('the feed buttons change language without a reload', async ({ page }) => {
  await page.goto('/latest_posts.html');
  await expect(page.locator('.post-card-view-btn').first()).toHaveText('View Post');

  await page.locator('#language-selector').selectOption('pt');
  await expect(page.locator('.post-card-view-btn').first()).toHaveText(pt.latestPosts.viewPost);
  await expect(page.locator('.post-card-view-btn').last()).toHaveText(pt.latestPosts.viewPost);
});

test('a post page in Portuguese has its labels translated', async ({ page, request }) => {
  const { posts } = await (await request.get('/posts?limit=1')).json();
  await page.addInitScript(() => localStorage.setItem('nexy.locale', 'pt'));
  await page.goto(`/post.html?id=${posts[0].id}`);

  await expect(page.getByRole('heading', { name: pt.post.comments })).toBeVisible();
  await expect(page.locator('.post-date')).toContainText(pt.post.createdAt);
});

test('the feed buttons are in Portuguese when the feed opens in Portuguese', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nexy.locale', 'pt'));
  await page.goto('/latest_posts.html');

  await expect(page.locator('h1')).toHaveText(pt.latestPosts.heading);
  await expect(page.locator('.post-card-view-btn').first()).toHaveText(pt.latestPosts.viewPost);
  await expect(page.locator('.post-card-view-btn').last()).toHaveText(pt.latestPosts.viewPost);
});
