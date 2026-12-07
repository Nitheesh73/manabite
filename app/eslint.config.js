// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettier,
  { ignores: ['dist/*', 'src/lib/database.types.ts', 'coverage/*', 'scripts/*'] },
  // RN <Text> renders apostrophes/quotes literally; this web-oriented rule adds noise only.
  { rules: { 'react/no-unescaped-entities': 'off' } },
]);
