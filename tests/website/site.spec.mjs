import { expect, test } from '@playwright/test';

// The website (docs/, published on GitHub Pages) in both languages. The pages
// are served locally from the repo, so these tests check the files that are
// about to be published.
const PAGES = [
  { lang: 'en', path: '/index.html', htmlLang: 'en', title: /social network simulator for media literacy/ },
  {
    lang: 'pt',
    path: '/pt/index.html',
    htmlLang: 'pt-PT',
    title: /simulador de rede social para a literacia mediática/,
  },
];
const STORE_URL = 'https://apps.microsoft.com/detail/9N9980J3KSJK';

// Keeps the tests offline: nothing outside the local server is fetched.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route(
    (url) => !url.href.startsWith(baseURL),
    (route) => route.abort()
  );
});

for (const { lang, path, htmlLang, title } of PAGES) {
  test.describe(`${lang.toUpperCase()} page`, () => {
    test('loads with no script errors and no missing files', async ({ page, baseURL }) => {
      const problems = [];
      page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
      page.on('console', (msg) => msg.type() === 'error' && problems.push(`console: ${msg.text()}`));
      page.on('response', (response) => {
        if (response.url().startsWith(baseURL) && response.status() >= 400) {
          problems.push(`${response.status()} ${response.url()}`);
        }
      });

      await page.goto(path);
      await expect(page).toHaveTitle(title);
      await expect(page.locator('html')).toHaveAttribute('lang', htmlLang);

      // Lazy images only load when scrolled to: load them all, wait until each
      // one has loaded or failed, and check none is broken. (Waiting for
      // "network idle" isn't enough: that state was already reached, so it
      // returns at once, before the images have even started loading.)
      const broken = await page.locator('img').evaluateAll(async (imgs) => {
        await Promise.all(
          imgs.map((img) => {
            img.loading = 'eager';
            if (img.complete) return null;
            return new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            });
          })
        );
        return imgs.filter((img) => img.naturalWidth === 0).map((img) => img.src);
      });
      expect(broken, 'images that did not load').toEqual([]);
      expect(problems).toEqual([]);
    });

    test('every link to the same site points to a file that exists', async ({ page, request }) => {
      await page.goto(path);
      const urls = await page
        .locator('a[href], link[href], script[src], img[src]')
        .evaluateAll((els) =>
          els.map((el) => el.href || el.src).filter((u) => u.startsWith(location.origin) && !u.includes('#'))
        );
      for (const url of new Set(urls)) {
        expect((await request.get(url)).status(), url).toBe(200);
      }
    });

    test('every link to a part of the page has a target, and no id is used twice', async ({ page }) => {
      await page.goto(path);
      const { missing, duplicates } = await page.evaluate(() => {
        const ids = Array.from(document.querySelectorAll('[id]'), (el) => el.id);
        const hashes = Array.from(document.querySelectorAll('a[href^="#"]'), (a) => a.getAttribute('href').slice(1));
        return {
          missing: [...new Set(hashes.filter((h) => h && !ids.includes(h)))],
          duplicates: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
        };
      });
      expect(missing, 'links to ids that do not exist').toEqual([]);
      expect(duplicates, 'ids used more than once').toEqual([]);
    });

    test('the Store button opens the Nexy Store page, and outside links are secure', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.hero a.btn').first()).toHaveAttribute('href', STORE_URL);
      const insecure = await page
        .locator('a[href^="http:"]')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
      expect(insecure).toEqual([]);
    });

    test('fits a phone screen without scrolling sideways', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(path);
      await page.getByRole('button', { name: /Expand all|Expandir tudo|Abrir tudo/ }).click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test('the English and Portuguese pages have the same sections, challenges and images', async ({ page }) => {
  const outline = async (path) => {
    await page.goto(path);
    return page.evaluate(() => ({
      ids: Array.from(document.querySelectorAll('[id]'), (el) => el.id),
      challenges: document.querySelectorAll('article.challenge').length,
      // Paths relative to the site root, so en and pt compare equal. Screenshots
      // of the app exist in each language (settings-en.jpg, settings-pt.jpg).
      // The challenges are left out: each page uses posts from its own
      // language's sample pack.
      images: Array.from(document.querySelectorAll('main img:not(article.challenge img)'), (img) =>
        new URL(img.src).pathname.replace(/-(en|pt)(\.\w+)$/, '-LANG$2')
      ),
    }));
  };
  const en = await outline('/index.html');
  const pt = await outline('/pt/index.html');
  expect(en.challenges).toBe(20);
  expect(pt.challenges).toBe(en.challenges);
  expect(pt.ids).toEqual(en.ids);
  expect(pt.images).toEqual(en.images);
});

test('the language switch goes from English to Portuguese and back', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('.lang-switch').getByRole('link', { name: 'PT' }).click();
  await expect(page).toHaveURL(/\/pt\/index\.html$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-PT');
  await page.locator('.lang-switch').getByRole('link', { name: 'EN' }).click();
  await expect(page).toHaveURL(/\/index\.html$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test.describe('Spot the fake challenge', () => {
  test('a menu link opens the closed challenge section', async ({ page }) => {
    await page.goto('/index.html');
    const challenge = page.locator('details#challenge');
    await expect(challenge).not.toHaveAttribute('open');
    await page.locator('nav').getByRole('link', { name: 'Spot the fake' }).click();
    await expect(challenge).toHaveAttribute('open');
    await expect(page.locator('#c1')).toBeVisible();
  });

  test('a link to one post scrolls to it', async ({ page }) => {
    await page.goto('/index.html#challenge');
    // The short route for adult groups is in the teachers' notes.
    await page.getByText('For teachers: using this in class').click();
    await page.locator('#challenge').getByRole('link', { name: '#6', exact: true }).click();
    await expect(page).toHaveURL(/#c6$/);
    await expect(page.locator('#c6')).toBeInViewport();
  });

  test('a post opened from a direct link shows hint and answer only when asked', async ({ page }) => {
    await page.goto('/index.html#c1');
    const post = page.locator('#c1');
    await expect(post).toBeInViewport();

    const hint = post.locator('details.reveal').filter({ hasText: 'Hint' });
    const answer = post.locator('details.reveal.answer');
    await expect(hint.locator('.reveal-body')).toBeHidden();
    await expect(answer.locator('.reveal-body')).toBeHidden();

    await hint.locator('summary').click();
    await expect(hint.locator('.reveal-body')).toBeVisible();
    await expect(answer.locator('.reveal-body')).toBeHidden();

    await answer.locator('summary').click();
    await expect(answer.locator('.verdict')).toHaveText('Engagement bait');
  });

  test('Expand all and Collapse all open and close every section', async ({ page }) => {
    await page.goto('/index.html');
    const sections = page.locator('details.section');
    const count = await sections.count();
    expect(count).toBeGreaterThan(5);

    await page.getByRole('button', { name: 'Expand all' }).click();
    await expect(page.locator('details.section[open]')).toHaveCount(count);
    await page.getByRole('button', { name: 'Collapse all' }).click();
    await expect(page.locator('details.section[open]')).toHaveCount(0);
  });

  for (const { button, answersShown } of [
    { button: 'Print worksheet (no answers)', answersShown: false },
    { button: 'Print with answers', answersShown: true },
  ]) {
    test(`"${button}" prints only the challenge, ${answersShown ? 'with' : 'without'} answers, then restores the page`, async ({
      page,
    }) => {
      // Replace the print dialog: record what the page looks like at that moment.
      await page.addInitScript(() => {
        window.print = () => {
          const shown = (sel) => Array.from(document.querySelectorAll(sel)).filter((d) => d.open).length;
          window.__printed = {
            openSections: Array.from(document.querySelectorAll('details.section[open]'), (d) => d.id),
            openAnswers: shown('details.reveal.answer'),
            answers: document.querySelectorAll('details.reveal.answer').length,
            worksheet: document.body.classList.contains('print-worksheet'),
            challengeOnly: document.body.classList.contains('print-challenge-only'),
            imagesNotLoaded: Array.from(document.images).filter((img) => !img.complete || img.naturalWidth === 0)
              .length,
          };
        };
      });
      await page.goto('/index.html');

      await page.getByRole('button', { name: 'Expand all' }).click();
      await page.getByText('For teachers: using this in class').click(); // where the print buttons are
      await page.getByRole('button', { name: button }).click();
      await page.waitForFunction(() => window.__printed);
      const printed = await page.evaluate(() => window.__printed);

      expect(printed.openSections).toEqual(['challenge']);
      expect(printed.openAnswers).toBe(answersShown ? printed.answers : 0);
      expect(printed.answers).toBe(20);
      expect(printed.challengeOnly).toBe(true);
      expect(printed.worksheet).toBe(!answersShown);
      expect(printed.imagesNotLoaded, 'images still loading when printing').toBe(0);

      // After the print dialog, the page goes back to how the reader left it.
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      await expect(page.locator('details.section[open]')).toHaveCount(await page.locator('details.section').count());
      await expect(page.locator('details.reveal[open]')).toHaveCount(0);
      await expect(page.locator('body')).not.toHaveClass(/print-/);
    });
  }
});
