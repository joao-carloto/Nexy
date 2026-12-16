import { expect, test } from '@playwright/test';
import { expectAccessible } from '../support/axe.mjs';
import { TEST_ADMIN_PASSWORD } from '../support/nexy-server.mjs';

// Every page students and teachers use, checked by axe-core once its content
// has loaded (the feed and posts are filled in by scripts).
const PAGES = [
  { name: 'feed', path: '/latest_posts.html', ready: '.post-frame' },
  { name: 'explore', path: '/explore.html', ready: '.post-frame, .grid-item, img' },
  { name: 'post', path: 'POST', ready: '.post-text' },
  { name: 'new student post', path: '/new_human_post.html', ready: 'form, textarea' },
  { name: 'new bot post', path: '/new_bot_post.html', ready: 'form, textarea, select' },
  { name: 'PsyOp', path: '/psyop.html', ready: 'form, textarea, select' },
  { name: 'teacher login', path: '/login.html', ready: '#password' },
  { name: '404', path: '/404.html', ready: 'body' },
];

for (const { name, path, ready } of PAGES) {
  test(`the ${name} page has no accessibility problems`, async ({ page, request }) => {
    let url = path;
    if (path === 'POST') {
      const { posts } = await (await request.get('/posts?limit=1')).json();
      url = `/post.html?id=${posts[0].id}`;
    }
    await page.goto(url);
    await expect(page.locator(ready).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
  });
}

for (const path of ['/manage_posts.html', '/manage_bots.html']) {
  test(`the teacher page ${path} has no accessibility problems`, async ({ page }) => {
    const login = await page.request.post('/login', { data: { password: TEST_ADMIN_PASSWORD } });
    expect(login.ok()).toBe(true);
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
  });
}

test('the Portuguese feed has no accessibility problems', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nexy.locale', 'pt'));
  await page.goto('/latest_posts.html');
  await expect(page.locator('.post-frame').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('lang', /^pt/);
  await expectAccessible(page);
});
