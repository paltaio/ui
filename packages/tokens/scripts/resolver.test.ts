import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { inlineSteps } from './inline.ts';
import { inputs, merge, permutations, readSteps, resolve } from './resolver.ts';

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

	test('action-hover mixes accent and base surface in oklab', () => {
		const hover = token('color.action-hover');
		if (hover?.type !== 'color') throw new Error('action-hover is not a color');
		const [l, c] = hover.value.components;
		expect(l).toBeCloseTo(0.8416, 4);
		expect(c).toBeCloseTo(0, 6);
		expect(hover.value.alpha).toBeUndefined();
	});

	test('the graphite theme replaces the theme tokens and what derives from them', () => {
		const graphite = resolve(merge(steps, { theme: 'graphite' }));
		expect(graphite.get('color.surface.base')?.value).toEqual({
			colorSpace: 'oklch',
			components: [0.15, 0.01, 60]
		});
		const hover = graphite.get('color.action-hover');
		if (hover?.type !== 'color') throw new Error('action-hover is not a color');
		const [l, c, h] = hover.value.components;
		expect(l).toBeCloseTo(0.838, 3);
		expect(c).toBeCloseTo(0.0082, 3);
		expect(h).toBeCloseTo(76.7, 0);
	});

	test('modifier contexts override the defaults', () => {
		const compact = resolve(merge(steps, { density: 'compact' }));
		expect(compact.get('row-h')?.value).toEqual({ value: 34, unit: 'px' });
		const onest = resolve(merge(steps, { font: 'onest' }));
		expect(onest.get('font.sans')?.value).toEqual(['Onest', 'sans-serif']);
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

	test('a mix with a literal string', () =>
		rejects(
			{
				a: {
					$type: 'color',
					$value: { colorSpace: 'oklch', components: [0.5, 0, 0] },
					$extensions: { 'me.palta.mix': { space: 'oklab', with: 'red', amount: 0.5 } }
				}
			},
			'me.palta.mix needs'
		));

	test('a mix of two colors in oklch', () =>
		rejects(
			{
				b: { $type: 'color', $value: { colorSpace: 'oklch', components: [0.2, 0, 0] } },
				a: {
					$type: 'color',
					$value: { colorSpace: 'oklch', components: [0.5, 0, 0] },
					$extensions: { 'me.palta.mix': { space: 'oklch', with: '{b}', amount: 0.5 } }
				}
			},
			'a: me.palta.mix with an alias needs space oklab'
		));
});
