import js from '@eslint/js';
import ts from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import importPlugin from 'eslint-plugin-import';
import preferActionButton from './eslint-rules/prefer-action-button.js';

const DOMAINS = [
  'identity', 'academic', 'people', 'teaching', 'assessment',
  'attendance', 'supplementary', 'finance', 'communication',
  'operations', 'analytics', 'settings',
];

const domainOverrides = DOMAINS.map((name) => ({
  files: [`src/domains/${name}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: [`@/domains/!(${name})/**`],
            message:
              'Import other domains only through their barrel (@/domains/<name>). Deep imports are forbidden (A7 §Import rules).',
          },
        ],
      },
    ],
  },
}));

const springsPlugin = {
  rules: {
    'prefer-action-button': preferActionButton,
  },
};

export default ts.config(
  js.configs.recommended,
  ...ts.configs.strictTypeChecked,
  ...ts.configs.stylisticTypeChecked,
  {
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      import: importPlugin,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
      },
    },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react-refresh/only-export-components': 'off',

      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/foundation',
              from: './src/domains',
              message:
                'Foundation must not import from domains. Register domains via the boot module (A7 §Import rules).',
            },
            {
              target: './src/foundation',
              from: './src/app',
              message: 'Foundation must not import from the app shell.',
            },
            {
              target: './src/foundation',
              from: './src/pages',
              message: 'Foundation must not import from route pages.',
            },
            {
              target: './src/domains',
              from: './src/app',
              message: 'Domains must not import from the app shell.',
            },
            {
              target: './src/domains',
              from: './src/pages',
              message: 'Domains must not import from route pages.',
            },
          ],
        },
      ],

      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['src/domains/**/*.{ts,tsx}'],
    plugins: { springs: springsPlugin },
    rules: {
      'springs/prefer-action-button': 'warn',
    },
  },
  ...domainOverrides,
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'src/types/supabase.ts',
      'src-tauri/**',
      'storybook-static/**',
      'eslint-rules/**',
    ],
  },
);