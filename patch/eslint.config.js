const js = require('@eslint/js');
const globals = require('globals');
const jsdoc = require('eslint-plugin-jsdoc');

module.exports = [
  {
    files: ['src/pkjs/**/*.js'],
    plugins: { jsdoc },
    languageOptions: {
      ecmaVersion: 5,
      sourceType: 'commonjs',
      globals: { ...globals.browser, Pebble: 'readonly', Promise: 'readonly' }
    },
    rules: {
      ...js.configs.recommended.rules,
      // Pebble PKJS is ES5 and loaded as a plain script; global 'use strict' is intentionally omitted.
      strict: 'off',
      eqeqeq: 'error',
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      curly: ['error', 'all'],
      'no-shadow': 'error',
      'no-implicit-coercion': 'error',
      'no-throw-literal': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'consistent-return': 'error',
      'default-case': 'error',
      'no-fallthrough': 'error',
      'no-param-reassign': 'error',
      'no-undef-init': 'error',
      'no-use-before-define': ['error', { functions: false }],
      complexity: ['error', 12],
      'max-depth': ['error', 4],
      'jsdoc/require-jsdoc': ['error', { publicOnly: true }],
      'jsdoc/require-param-type': 'error',
      'jsdoc/require-returns-type': 'error',
      'jsdoc/check-param-names': 'error',
      'jsdoc/check-types': 'error',
      'jsdoc/valid-types': 'error',
      'jsdoc/require-description': 'off',
      'jsdoc/require-example': 'off',
      'jsdoc/require-param-description': 'off'
    }
  }
];
