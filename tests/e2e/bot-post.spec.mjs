import { expect, test } from '@playwright/test';
import { DEFAULT_TEXT_REPLY } from '../support/mock-openai.mjs';

test('a teacher generates a fake-news bot post and lands on it', async ({ page }) => {
  await page.goto('/new_bot_post.html');
  await page.locator('#topic').fill('Local elections');
  await page.locator('#isFakeNews').selectOption('true');
  await page.locator('#numComments').fill('2');
  await page.locator('#postForm button[type="submit"]').click();

  await expect(page).toHaveURL(/\/post\.html\?id=\w+$/);
  await expect(page.locator('.post-text')).toHaveText(DEFAULT_TEXT_REPLY);
  await expect(page.locator('.comment')).toHaveCount(2);

  // The new post is now the first one in the feed.
  await page.goto('/latest_posts.html');
  await expect(page.locator('.post-frame').first().locator('.post-card-text')).toHaveText(`${DEFAULT_TEXT_REPLY}...`);
});
