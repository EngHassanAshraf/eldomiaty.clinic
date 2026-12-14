import nextPlugin from '@next/eslint-plugin-next';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default [
    {
        ignores: [
            '.next/**',
            'node_modules/**',
            'next-env.d.ts',
        ],
    },
    ...tseslint.configs.recommended,
    {
        files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
        plugins: {
            '@next/next': nextPlugin,
            react: reactPlugin,
            'react-hooks': reactHooksPlugin,
        },
        rules: {
            'react/no-unescaped-entities': 'off',
            '@next/next/no-img-element': 'off',
            'react-hooks/exhaustive-deps': 'warn',

            // The "omit by destructuring" idiom is the standard way to drop a
            // key from an object, and it is used deliberately in several
            // places. The default rule flags the omitted key as unused.
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    // `ignoreRestSiblings` allows `const { token: _t, ...rest } = options`
                    // — the omitted key is consumed by the rest pattern.
                    ignoreRestSiblings: true,
                },
            ],
        },
    },
];
