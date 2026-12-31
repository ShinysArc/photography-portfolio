import next from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';
import unusedImports from 'eslint-plugin-unused-imports';

const config = [
  { ignores: ['.next/', 'out/', 'dist/', 'coverage/', 'next-env.d.ts', 'data/cache.json'] },
  ...next,
  prettier, // turns off rules that conflict with Prettier
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    plugins: { 'unused-imports': unusedImports },
    rules: {
      // Unused imports/vars
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],

      // Import hygiene
      'import/order': [
        'warn',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'type',
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],

      // These two are for the React compiler, which this site doesn't use. The gallery reads its last
      // layout from refs on purpose, and a few components wait for the browser before rendering.
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',

      // Quality
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'prefer-const': 'warn',
    },
  },
];

export default config;
