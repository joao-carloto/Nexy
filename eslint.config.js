import js from '@eslint/js';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';

export default [
  {
    // electron/wizard/*.js runs in a sandboxed renderer (browser globals, no
    // Node), same as everything under public/ -- excluded for the same reason.
    // docs/ is the GitHub Pages site, also browser-only.
    ignores: ['node_modules/', 'public/', 'electron/wizard/*.js', 'docs/'],
  },
  js.configs.recommended,
  prettierConfig,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': 'off',
    },
  },
  {
    // Playwright tests run in Node, but the callbacks passed to page.evaluate()
    // run in the browser page.
    files: ['tests/e2e/**/*.mjs', 'tests/website/**/*.mjs'],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
];
