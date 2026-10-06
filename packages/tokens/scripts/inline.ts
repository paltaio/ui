import { loadSteps } from './resolver.ts';

type Tokens = Record<string, unknown>;

/** Steps for tests: one set of inline tokens, then an optional `mode` modifier. */
export function inlineSteps(set: Tokens, contexts?: Record<string, Tokens>) {
	return loadSteps(
		{
			version: '2025.10',
			sets: { base: { sources: [set] } },
			modifiers: contexts
				? {
						mode: {
							contexts: Object.fromEntries(
								Object.entries(contexts).map(([name, tokens]) => [name, [tokens]])
							)
						}
					}
				: {},
			resolutionOrder: [
				{ $ref: '#/sets/base' },
				...(contexts ? [{ $ref: '#/modifiers/mode' }] : [])
			]
		},
		() => Promise.reject(new Error('inline steps have no files'))
	);
}
