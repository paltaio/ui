import path from 'node:path';
import js from '@eslint/js';
import oxlint from 'eslint-plugin-oxlint';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		// TypeScript reports undefined names; the core rule misreads type-only globals.
		rules: { 'no-undef': 'off' }
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		},
		rules: {
			'svelte/no-at-const-tags': 'error',
			'svelte/prefer-derived-over-derived-by': 'error',
			'svelte/require-event-prefix': 'error',
			'svelte/no-top-level-browser-globals': 'error',
			'svelte/html-self-closing': ['error', 'default'],
			'svelte/no-bind-value-on-checkable-inputs': 'error',
			'svelte/no-conflicting-module-names': 'error',
			'svelte/valid-compile': 'error'
		}
	},
	{
		files: ['packages/ui/src/**'],
		ignores: ['**/*.test.ts', '**/*.test.svelte'],
		rules: {
			'svelte/no-add-event-listener': 'error',
			'no-restricted-syntax': [
				'error',
				{
					selector:
						"CallExpression:matches([callee.name='removeEventListener'], [callee.property.name='removeEventListener'])",
					message:
						'Use `on()` from `svelte/events`, which returns the function that removes the listener.'
				},
				{
					selector:
						"CallExpression:matches([callee.name='matchMedia'], [callee.property.name='matchMedia'])",
					message: 'Use `MediaQuery` from `svelte/reactivity`.'
				},
				{
					selector: "SvelteDirective[kind='Class']",
					message: 'Use `class={{ name: condition }}`, merged with any other class value.'
				},
				{
					selector:
						"CallExpression[typeArguments][arguments.length>0]:matches([callee.name='$state'], [callee.object.name='$state'][callee.property.name='raw'])",
					message:
						'Annotate the variable instead: `let x: T = $state(value)`. `$state<T>()` is for no initial value.'
				}
			]
		}
	},
	// Oxlint runs first; this turns off the ESLint rules it already covers.
	oxlint.buildFromOxlintConfigFile(path.resolve(import.meta.dirname, '.oxlintrc.json'))
);
