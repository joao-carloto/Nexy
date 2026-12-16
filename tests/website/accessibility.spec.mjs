import { test } from '@playwright/test';
import { expectAccessible } from '../support/axe.mjs';

// Both website pages, checked twice: as a visitor first sees them, and with
// every section, hint and answer open (axe skips what is hidden).
for (const path of ['/index.html', '/pt/index.html']) {
  test(`the website ${path} has no accessibility problems as first shown`, async ({ page }) => {
    await page.goto(path);
    await expectAccessible(page);
  });

  test(`the website ${path} has no accessibility problems with everything open`, async ({ page }) => {
    await page.goto(path);
    await page.locator('details').evaluateAll((all) => all.forEach((d) => (d.open = true)));
    await expectAccessible(page);
  });
}
