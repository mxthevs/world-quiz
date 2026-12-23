// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import astro from 'eslint-plugin-astro';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import wq from './tools/eslint-plugin-wq.js';

export default defineConfig(
  globalIgnores([
    'dist/',
    '.astro/',
    'public/',
    'src/data/generated/',
    'data-pipeline/generated/',
    'data-pipeline/sources/',
    'playwright-report/',
    'test-results/',
    // Wrangler's local state and `wrangler deploy --dry-run --outdir` bundles.
    '.wrangler/',
  ]),

  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  astro.configs['jsx-a11y-recommended'],

  // Type-aware rules for TypeScript sources (floating promises, unsafe any, ...).
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  {
    files: ['**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
  },

  // Runtime globals per area.
  { files: ['src/**'], languageOptions: { globals: globals.browser } },
  {
    files: [
      'data-pipeline/**',
      'scripts/**',
      'integrations/**',
      'tools/**',
      '.claude/hooks/**',
      'tests/**',
      '*.{js,mjs,ts}',
      'src/og/**',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['integrations/sw-template.js'],
    languageOptions: {
      // Placeholders replaced at build time by integrations/service-worker.mjs.
      globals: {
        ...globals.serviceworker,
        __VERSION__: 'readonly',
        __PRECACHE__: 'readonly',
        __BASE__: 'readonly',
      },
    },
  },

  // Project rules.
  {
    plugins: { wq },
    rules: {
      'wq/arrow-body-multiline': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'smart'],
      // Use `useDialog` (src/features/shared/dialog/) instead of the browser's dialogs.
      'no-alert': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },

  {
    files: ['**/*.tsx'],
    rules: {
      // Astro islands are server-rendered: client-only state (localStorage, URL) has to be read
      // after hydration, in an effect, or the first client render would not match the HTML.
      'react-hooks/set-state-in-effect': 'off',
    },
  },

  // CLI scripts report progress on stdout.
  { files: ['data-pipeline/**', 'scripts/**'], rules: { 'no-console': 'off' } },
);
