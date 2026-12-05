import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { inlineSteps } from './inline.ts';
import { inputs, loadSteps, merge, permutations, readSteps, resolve } from './resolver.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const defaults = resolve(merge(steps, {}));
const token = (path: string) => defaults.get(path);

describe('palta tokens', () => {
	test('aliases resolve to the target value', () => {
		expect(token('color.action')?.value).toEqual(token('color.content.primary')?.value);
		expect(token('gutter')?.value).toEqual({ value: 20, unit: 'px' });
	});

	test('a transparent mix keeps the color and scales its alpha', () => {
		const hover = token('color.state.hover');
		expect(hover?.type).toBe('color');
		if (hover?.type !== 'color') return;
		expect(hover.value.components).toEqual([0.955, 0, 0]);
		expect(hover.value.alpha).toBeCloseTo(0.05, 6);
	});

	test('every permutation resolves to the same token set', () => {
		const all = permutations(steps);
		expect(all.map(({ input }) => input)).toEqual(inputs(steps));
		for (const { tokens } of all) expect(tokens.size).toBe(defaults.size);
	});
});

describe('resolution', () => {
	test('an untyped alias takes the type of its target', async () => {
		const tokens = resolve(
			merge(await inlineSteps({ a: { $type: 'number', $value: 2 }, b: { $value: '{a}' } }), {})
		);
		expect(tokens.get('b')).toMatchObject({ type: 'number', value: 2 });
	});

	test('alias cycles', async () => {
		const cycle = await inlineSteps({
			a: { $type: 'number', $value: '{b}' },
			b: { $type: 'number', $value: '{a}' }
		});
		expect(() => resolve(merge(cycle, {}))).toThrow('alias cycle: a -> b -> a');
	});

	test('missing alias targets', async () => {
		const missing = await inlineSteps({ a: { $type: 'number', $value: '{nope}' } });
		expect(() => resolve(merge(missing, {}))).toThrow('a: references missing token nope');
	});

	test('permutations that disagree on a type', async () => {
		const disagree = await inlineSteps(
			{},
			{
				one: { a: { $type: 'number', $value: 1 } },
				two: { a: { $type: 'fontWeight', $value: 400 } }
			}
		);
		expect(() => permutations(disagree)).toThrow('a: is fontWeight');
	});

	test('a token defined in two files of one context', async () => {
		const files: Record<string, Record<string, unknown>> = {
			'one.tokens.json': { twice: { $type: 'number', $value: 1 } },
			'two.tokens.json': { twice: { $type: 'number', $value: 2 } }
		};
		const steps = loadSteps(
			{
				version: '2025.10',
				modifiers: {
					mode: {
						contexts: { only: [{ $ref: 'one.tokens.json' }, { $ref: 'two.tokens.json' }] }
					}
				},
				resolutionOrder: [{ $ref: '#/modifiers/mode' }]
			},
			(ref) => Promise.resolve(files[ref])
		);
		await expect(steps).rejects.toThrow(
			'twice: defined in both one.tokens.json and two.tokens.json'
		);
	});

	test('a scale multiplies the dimension of an alias and keeps its unit', async () => {
		const tokens = resolve(
			merge(
				await inlineSteps({
					width: { $type: 'dimension', $value: { value: 2, unit: 'px' } },
					inside: { $value: '{width}', $extensions: { 'io.palta.scale': -1 } },
					wide: {
						$type: 'dimension',
						$value: { value: 1.5, unit: 'rem' },
						$extensions: { 'io.palta.scale': 2 }
					}
				}),
				{}
			)
		);
		expect(tokens.get('inside')).toMatchObject({
			type: 'dimension',
			value: { value: -2, unit: 'px' }
		});
		expect(tokens.get('wide')).toMatchObject({
			type: 'dimension',
			value: { value: 3, unit: 'rem' }
		});
	});

	test('a scale on an alias to a number', async () => {
		const scaled = await inlineSteps({
			n: { $type: 'number', $value: 2 },
			a: { $value: '{n}', $extensions: { 'io.palta.scale': 2 } }
		});
		expect(() => resolve(merge(scaled, {}))).toThrow('a: io.palta.scale needs a dimension');
	});

	test('a token defined in two steps', async () => {
		const steps = inlineSteps(
			{ twice: { $type: 'number', $value: 1 } },
			{ one: { twice: { $type: 'number', $value: 2 } } }
		);
		await expect(steps).rejects.toThrow('twice: defined in both the base and the mode step');
	});
});

describe('parsing rejects', () => {
	const rejects = (tokens: Record<string, unknown>, message: string) =>
		expect(inlineSteps(tokens)).rejects.toThrow(message);

	test('a literal without a type', () => rejects({ a: { $value: 1 } }, 'a: has no $type'));

	test('a malformed color', () =>
		rejects(
			{ a: { $type: 'color', $value: { colorSpace: 'oklch', components: [0.5, 0.1] } } },
			'a: oklch needs three numeric components'
		));

	test('a dimension in em', () =>
		rejects(
			{ a: { $type: 'dimension', $value: { value: 1, unit: 'em' } } },
			'a: expected { value, unit } with unit px or rem'
		));

	test('unsupported group keys', () =>
		rejects({ g: { $root: { $type: 'number', $value: 1 } } }, 'g: $root is not supported'));

	test('a scale that is not a number', () =>
		rejects(
			{
				a: {
					$type: 'dimension',
					$value: { value: 2, unit: 'px' },
					$extensions: { 'io.palta.scale': '-1' }
				}
			},
			'a: io.palta.scale must be a number'
		));

	test('a mix with a literal string', () =>
		rejects(
			{
				a: {
					$type: 'color',
					$value: { colorSpace: 'oklch', components: [0.5, 0, 0] },
					$extensions: { 'io.palta.mix': { space: 'oklab', with: 'red', amount: 0.5 } }
				}
			},
			'io.palta.mix needs'
		));

	test('a mix of two colors in oklch', () =>
		rejects(
			{
				b: { $type: 'color', $value: { colorSpace: 'oklch', components: [0.2, 0, 0] } },
				a: {
					$type: 'color',
					$value: { colorSpace: 'oklch', components: [0.5, 0, 0] },
					$extensions: { 'io.palta.mix': { space: 'oklch', with: '{b}', amount: 0.5 } }
				}
			},
			'a: io.palta.mix with an alias needs space oklab'
		));
});
