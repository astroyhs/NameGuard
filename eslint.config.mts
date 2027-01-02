import { defineConfig, globalIgnores } from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';
import { parser as tsparser } from 'typescript-eslint';

export default defineConfig([
	globalIgnores([
		'node_modules',
		'main.js',
		'esbuild.config.ts',
		'eslint.config.mts',
		'vitest.config.mts',
		'scripts',
	]),
	...obsidianmd.configs.recommended,
	{
		files: ['**/*.ts'],
		languageOptions: {
			parser: tsparser,
			parserOptions: { project: './tsconfig.json' },
		},
		rules: {
			'obsidianmd/prefer-file-manager-trash-file': 'error',
		},
	},
]);
