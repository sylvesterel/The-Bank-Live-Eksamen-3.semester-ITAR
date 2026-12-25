import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['**/dist', '**/node_modules', 'docs/design/**'] },
  js.configs.recommended,
  {
    files: ['backend/**/*.js', 'systemone/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['frontend/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  { files: ['frontend/**/*.{js,jsx}'], ...reactHooks.configs.flat.recommended },
];
