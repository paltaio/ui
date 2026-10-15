import { afterAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tokensJson } from './json.ts';
import { motionFiles, motionOf } from './motion.ts';
import { readSteps } from './resolver.ts';
import type { ModifierMap, TokenEntry, TokensFileOf } from './types.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const json = tokensJson(steps);
const temp = await mkdtemp(join(tmpdir(), 'palta-tokens-motion-'));

afterAll(() => rm(temp, { recursive: true, force: true }));

test('takes each duration in milliseconds and each easing as its four numbers', () => {
	const { durations, easings } = motionOf(json);
	expect(durations.jump).toBe(400);
	expect(durations.fast).toBe(120);
	expect(durations.hover).toBe(durations.fast);
	expect(easings.standard).toEqual([0.2, 0, 0, 1]);
});

test('motion.js exports the values its types name', async () => {
	const files = motionFiles(json);
	// Bun does not load a `data:` module that holds an array literal as an ES module.
	const path = join(temp, 'motion.js');
	await Bun.write(path, files['motion.js']);
	const module = await import(path);
	const { durations, easings } = motionOf(json);
	expect(module.durations).toEqual(durations);
	expect(module.easings).toEqual(easings);
	expect(files['motion.d.ts']).toMatch(/readonly\s+"jump"\s*:\s*number\s*;/);
	expect(files['motion.d.ts']).toMatch(/readonly\s+"standard"\s*:\s*readonly \[number/);
});

test('a duration that changes with a context fails the build', () => {
	const entry = (value: number): TokenEntry => ({
		type: 'duration',
		value: { value, unit: 'ms' },
		css: { name: '--palta-duration-jump', value: `${value}ms` }
	});
	const file: TokensFileOf<ModifierMap> = {
		modifiers: {},
		permutations: [
			{ input: { density: 'comfortable' }, tokens: { 'duration.jump': entry(400) } },
			{ input: { density: 'compact' }, tokens: { 'duration.jump': entry(300) } }
		]
	};
	expect(() => motionOf(file)).toThrow(/duration\.jump: is 300ms for/);
});
