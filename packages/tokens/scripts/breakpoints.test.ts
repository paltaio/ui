import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { breakpointFiles, breakpointsOf } from './breakpoints.ts';
import { tokensJson } from './json.ts';
import { readSteps } from './resolver.ts';
import type { ModifierMap, TokenEntry, TokensFileOf } from './types.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const json = tokensJson(steps);
type Dimension = { $value: { value: number; unit: string } };
const base: { breakpoint: Record<'compact' | 'sidebar' | 'panel', Dimension> } = await Bun.file(
	join(import.meta.dir, '../src/base.tokens.json')
).json();

test('takes each breakpoint token by the rest of its path, with its CSS value', () => {
	const css = ({ $value: { value, unit } }: Dimension) => `${value}${unit}`;
	expect(breakpointsOf(json)).toEqual({
		compact: css(base.breakpoint.compact),
		sidebar: css(base.breakpoint.sidebar),
		panel: css(base.breakpoint.panel)
	});
});

test('breakpoints.js exports the values its types name', async () => {
	const files = breakpointFiles(json);
	const module = await import(
		`data:text/javascript,${encodeURIComponent(files['breakpoints.js'])}`
	);
	expect(module.breakpoints).toEqual(breakpointsOf(json));
	for (const name of ['compact', 'sidebar', 'panel']) {
		expect(files['breakpoints.d.ts']).toMatch(
			new RegExp(`readonly\\s+"${name}"\\s*:\\s*string\\s*;`)
		);
	}
});

test('a breakpoint that changes with a context fails the build', () => {
	const entry = (value: number): TokenEntry => ({
		type: 'dimension',
		value: { value, unit: 'px' },
		css: { name: '--palta-breakpoint-sidebar', value: `${value}px` }
	});
	const file: TokensFileOf<ModifierMap> = {
		modifiers: {},
		permutations: [
			{ input: { density: 'comfortable' }, tokens: { 'breakpoint.sidebar': entry(768) } },
			{ input: { density: 'compact' }, tokens: { 'breakpoint.sidebar': entry(640) } }
		]
	};
	expect(() => breakpointsOf(file)).toThrow(/breakpoint\.sidebar: is 640px for/);
});
