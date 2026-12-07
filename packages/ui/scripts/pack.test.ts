import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, expect, test } from 'vitest';

const root = join(import.meta.dirname, '..');
const temp = await mkdtemp(join(tmpdir(), 'palta-ui-pack-'));

afterAll(() => rm(temp, { recursive: true, force: true }));

const tarball = resolve(
	temp,
	execFileSync('bun', ['pm', 'pack', '--ignore-scripts', '--quiet', '--destination', temp], {
		cwd: root,
		encoding: 'utf8'
	}).trim()
);
const files = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' })
	.trim()
	.split('\n')
	.map((path) => path.replace(/^package\//, ''));
const manifest = JSON.parse(
	execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], { encoding: 'utf8' })
);

test('the tarball holds the license, notices, readme, manifest, and build output', () => {
	for (const file of [
		'LICENSE',
		'THIRD_PARTY_NOTICES',
		'README.md',
		'package.json',
		'dist/index.js',
		'docs/setup.md',
		'icons-dist/manifest.json'
	]) {
		expect(files).toContain(file);
	}
});

test('the tarball holds nothing outside dist, icons-dist and docs besides the top-level files', () => {
	const topLevel = ['LICENSE', 'THIRD_PARTY_NOTICES', 'README.md', 'package.json'];
	const outside = files.filter(
		(file) =>
			!file.startsWith('dist/') &&
			!file.startsWith('icons-dist/') &&
			!file.startsWith('docs/') &&
			!topLevel.includes(file)
	);
	expect(outside).toEqual([]);
	expect(files.filter((file) => /\.(test|spec)\./.test(file))).toEqual([]);
});

test('the packed manifest names @paltaio/ui-tokens as a peer and has no workspace ranges', () => {
	expect(manifest.peerDependencies['@paltaio/ui-tokens']).toMatch(
		/^\^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
	);
	expect(manifest.dependencies?.['@paltaio/ui-tokens']).toBeUndefined();
	expect(JSON.stringify(manifest)).not.toContain('workspace:');
});
