// @ts-check
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import playwright from 'eslint-plugin-playwright';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const NO_FIXED_PAUSES =
  'Fixed pauses are not allowed. Poll with a web-first assertion or expect.poll, capped by MAX_BACKEND_POLL_TIME_MS (docs/DECISIONS.md, decision 11).';

const fixedPauseImports = [
  { name: 'node:timers/promises', message: NO_FIXED_PAUSES },
  { name: 'timers/promises', message: NO_FIXED_PAUSES },
];

// Playwright rules that guard against flaky waiting in any code that drives a page.
const reliableWaitingRules = {
  'playwright/missing-playwright-await': 'error',
  'playwright/no-wait-for-timeout': 'error',
  'playwright/no-wait-for-selector': 'error',
  'playwright/no-wait-for-navigation': 'error',
  'playwright/no-networkidle': 'error',
  'playwright/no-magic-timeouts': 'error',
  'playwright/require-to-pass-timeout': 'error',
  'playwright/no-force-option': 'error',
  'playwright/no-element-handle': 'error',
  'playwright/no-eval': 'error',
  'playwright/no-page-pause': 'error',
};

export default defineConfig(
  globalIgnores([
    'playwright-report/',
    'test-results/',
    'blob-report/',
    'allure-results/',
    'allure-report/',
    'ci-reports/',
  ]),

  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Plain JavaScript files (this one, Node scripts) are outside the TypeScript project.
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  {
    // Layering rules from CLAUDE.md, enforced by the linter instead of remembered.
    files: ['**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message:
            'Read settings from src/config. It is the only module that reads the environment, so every value is validated in one place.',
        },
      ],
      'no-restricted-globals': ['error', { name: 'setTimeout', message: NO_FIXED_PAUSES }],
      '@typescript-eslint/no-restricted-imports': ['error', { paths: fixedPauseImports }],
    },
  },
  {
    files: ['src/config/**/*.ts'],
    rules: {
      'no-restricted-properties': 'off',
    },
  },

  {
    files: ['src/**/*.ts'],
    plugins: { playwright },
    rules: {
      ...reliableWaitingRules,
      'playwright/prefer-native-locators': 'error',
    },
  },

  {
    files: ['tests/**/*.ts'],
    extends: [playwright.configs['flat/recommended']],
    rules: {
      ...reliableWaitingRules,
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            ...fixedPauseImports,
            {
              name: '@playwright/test',
              message:
                'Import test and expect from src/fixtures, so every spec gets the project fixtures.',
              allowTypeImports: true,
            },
          ],
          patterns: [
            {
              group: ['**/src/api/**', '**/src/pages/**', '**/src/mocks/**', '**/src/config/**'],
              message:
                'Specs receive API clients, page objects, mocks and settings through fixtures (src/fixtures).',
              allowTypeImports: true,
            },
          ],
        },
      ],
      // Specs describe behaviour; selectors belong in page objects.
      'playwright/no-raw-locators': 'error',
      // A test may be skipped only conditionally and with a reason that a reader can act on.
      'playwright/no-skipped-test': ['error', { allowConditional: true }],
      'playwright/require-annotation-reason': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'CallExpression[callee.property.name="fixme"]:matches([arguments.0.value=type(string)], [arguments.0.type="TemplateLiteral"])',
          message:
            'Declaring a test as fixme leaves no room for a reason. Call test.fixme(condition, reason) inside the test instead.',
        },
      ],
      'playwright/prefer-lowercase-title': 'error',
      'playwright/valid-test-tags': [
        'error',
        { allowedTags: ['@ui', '@api', '@mocked', '@smoke'] },
      ],
    },
  },

  prettier,
);
