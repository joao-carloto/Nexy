// Commenting on a post. The answers come from the mock OpenAI API, so they are
// always DEFAULT_TEXT_REPLY.
import { expect, test } from '@playwright/test';
import { DEFAULT_TEXT_REPLY } from '../support/mock-openai.mjs';

// The navbar picks the student's random persona and keeps it in localStorage;
// the comment buttons need it.
async function openPostAsStudent(page, request) {
  const { posts } = await (await request.get('/posts?limit=1')).json();
  await page.goto(`/post.html?id=${posts[0].id}`);
  await expect(page.locator('.post-text')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('randomUser')), { message: 'persona selected' })
    .not.toBeNull();
  return page.evaluate(() => JSON.parse(localStorage.getItem('randomUser')).userId);
}

test('a student comment gets an answer from a bot that names the student', async ({ page, request }) => {
  const userId = await openPostAsStudent(page, request);

  await page.locator('#commentText').fill('I think this photo is old.');
  await page.locator('#commentForm button[type="submit"]').click();

  const comments = page.locator('.comment');
  await expect(comments.filter({ hasText: 'I think this photo is old.' }).locator('.comment-user')).toHaveText(userId);
  const reply = comments.last();
  await expect(reply.locator('.comment-text')).toHaveText(`@${userId} ${DEFAULT_TEXT_REPLY}`);
  await expect(reply.locator('.comment-user')).not.toHaveText(userId);
  await expect(page.locator('#commentText')).toHaveValue('');
});

test('the bot comment button adds a generated comment', async ({ page, request }) => {
  await openPostAsStudent(page, request);
  const comments = page.locator('.comment');
  const before = await comments.count();

  await page.locator('#commentTone').selectOption('negative');
  await page.locator('#addBotComment').click();

  await expect(comments).toHaveCount(before + 1);
  await expect(comments.last().locator('.comment-text')).toHaveText(DEFAULT_TEXT_REPLY);
});
