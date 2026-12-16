// Accessibility checks with axe-core, against WCAG 2.1 levels A and AA (the
// level public bodies in the EU, schools included, are required to meet).
import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Fails with a readable report: one line per rule broken, then each distinct
// problem with how many elements have it and the first of them. (A feed with
// 20 posts has the same contrast problem 20 times; it's listed once.)
export async function expectAccessible(page, { exclude = [], disableRules = [] } = {}) {
  let builder = new AxeBuilder({ page }).withTags(WCAG_AA);
  if (disableRules.length) builder = builder.disableRules(disableRules);
  for (const selector of exclude) builder = builder.exclude(selector);
  const { violations } = await builder.analyze();

  const report = violations.map((v) => {
    const problems = new Map();
    for (const node of v.nodes) {
      const why = (node.failureSummary || '')
        .split('\n')
        .slice(1)
        .join(' ')
        .replace(/ Expected contrast ratio.*$/, '')
        .trim();
      const entry = problems.get(why) || { count: 0, first: node.target.join(' ') };
      entry.count += 1;
      problems.set(why, entry);
    }
    const lines = [...problems].map(([why, { count, first }]) => `  ${count}× ${first}: ${why}`);
    return `[${v.impact}] ${v.id}: ${v.help}\n${lines.join('\n')}`;
  });
  expect(report, `accessibility problems on ${page.url()}`).toEqual([]);
}
