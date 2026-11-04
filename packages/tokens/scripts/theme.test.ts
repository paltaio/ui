import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { merge, readSteps, resolve, type ResolvedToken, type Step } from './resolver.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const theme = steps.find(
	(step): step is Extract<Step, { kind: 'modifier' }> =>
		step.kind === 'modifier' && step.name === 'theme'
);
if (!theme) throw new Error('the resolver has no theme modifier');
const [reference, ...others] = Object.keys(theme.contexts);
const resolved = Object.fromEntries(
	Object.keys(theme.contexts).map((name) => [name, resolve(merge(steps, { theme: name }))])
);

/**
 * What a theme may not change in a shadow: its layers in CSS order, `inset x y blur spread`, each
 * marked `transparent` when its color has alpha 0 and paints nothing.
 */
const geometry = (token: ResolvedToken | undefined) =>
	token?.type === 'shadow'
		? token.value
				.map(({ inset, offsetX, offsetY, blur, spread, color }) =>
					[
						inset ? 'inset' : '',
						...[offsetX, offsetY, blur, spread].map((m) => m.value + m.unit),
						color.alpha === 0 ? 'transparent' : ''
					]
						.join(' ')
						.trim()
				)
				.join(', ')
		: String(token?.type);

describe('themes', () => {
	test('define only colors and shadows', () => {
		const offenders = Object.entries(theme.contexts).flatMap(([name, sources]) =>
			sources
				.flatMap((source) => source.tokens)
				.flatMap(({ path, type }) => {
					const found = type ?? resolved[name].get(path)?.type;
					return found === 'color' || found === 'shadow' ? [] : [`${name}: ${path} is ${found}`];
				})
		);
		expect(offenders).toEqual([]);
	});

	test('give every shadow the same layers, offsets, blur, spread and inset, transparent in all or none', () => {
		const offenders = [...resolved[reference].values()]
			.filter((token) => token.type === 'shadow')
			.flatMap(({ path }) => {
				const expected = geometry(resolved[reference].get(path));
				return others.flatMap((name) => {
					const found = geometry(resolved[name].get(path));
					return found === expected ? [] : [`${path}: ${reference} ${expected}; ${name} ${found}`];
				});
			});
		expect(offenders).toEqual([]);
	});
});
