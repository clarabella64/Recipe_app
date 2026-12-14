// Lint rules for the project: Expo's recommended set plus a few project tweaks.
// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'coverage/*'],
  },
  {
    // Test files: allow Jest's globals, and allow jest.mock(...) above the imports
    // (Jest moves those calls to the top anyway, so the order is correct when it runs).
    files: ['**/*.test.js', 'tests/**/*.js', 'jest.setup.js', 'jest.after.js'],
    languageOptions: {
      globals: globals.jest,
    },
    rules: {
      'import/first': 'off',
    },
  },
  {
    // The Cloud Functions run in Node (CommonJS), not in the app.
    files: ['functions/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['src/screens/ShoppingScreen.js'],
    rules: {
      'react/no-unescaped-entities': 'off',
    },
  },
]);
