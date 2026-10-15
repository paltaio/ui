import { afterAll, expect, test } from 'bun:test';
import { $ } from 'bun';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = join(import.meta.dir, '..');
const temp = await mkdtemp(join(tmpdir(), 'palta-tokens-pack-'));

afterAll(() => rm(temp, { recursive: true, force: true }));

const tarball = (
	await $`bun pm pack --ignore-scripts --quiet --destination ${temp}`.cwd(root).text()
).trim();
const files = (await $`tar -tzf ${resolve(temp, tarball)}`.text())
	.trim()
	.split('\n')
	.map((path) => path.replace(/^package\//, ''));

test('the tarball holds the license, readme, manifest, and build output', () => {
	for (const file of [
		'LICENSE',
		'README.md',
		'package.json',
		'dist/css/tokens.css',
		'dist/css/fonts/instrument.css',
		'dist/tokens.json',
		'dist/tokens.json.d.ts',
		'dist/appearance.js',
		'dist/appearance.d.ts',
		'dist/breakpoints.js',
		'dist/breakpoints.d.ts',
		'dist/motion.js',
		'dist/motion.d.ts',
		'dist/prepaint.js'
	]) {
		expect(files).toContain(file);
	}
});

test('the tarball holds nothing outside dist besides the top-level files', () => {
	const topLevel = ['LICENSE', 'README.md', 'package.json'];
	expect(files.filter((file) => !file.startsWith('dist/') && !topLevel.includes(file))).toEqual([]);
	expect(files.filter((file) => /\.(test|spec)\./.test(file))).toEqual([]);
});

test('every font family ships its license and at least one woff2', () => {
	const families = new Set(
		files.flatMap((file) => file.match(/^dist\/fonts\/([^/]+)\//)?.[1] ?? [])
	);
	expect(families.size).toBeGreaterThan(0);
	for (const family of families) {
		expect(files).toContain(`dist/fonts/${family}/LICENSE`);
		expect(
			files.some((file) => file.startsWith(`dist/fonts/${family}/`) && file.endsWith('.woff2'))
		).toBe(true);
	}
});
