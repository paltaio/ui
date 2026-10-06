import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { generate } from './icons.js';

const config = join(import.meta.dirname, '../icons.json');
const temp = await mkdtemp(join(tmpdir(), 'palta-icons-'));

afterAll(() => rm(temp, { recursive: true, force: true }));

async function run(dir: string) {
	await generate({ config, module: join(dir, 'module'), assets: join(dir, 'assets') });
	const files = await readdir(dir, { recursive: true, withFileTypes: true });
	const output = files
		.filter((file) => file.isFile())
		.map((file) => join(file.parentPath, file.name))
		.sort();
	return Promise.all(
		output.map(async (path) => [relative(dir, path), await readFile(path, 'utf8')] as const)
	);
}

test('two runs write identical files', async () => {
	const first = await run(join(temp, 'a'));
	const second = await run(join(temp, 'b'));

	expect(first.length).toBeGreaterThan(2);
	expect(second).toEqual(first);
});

test('rejects an unknown iconify id', async () => {
	const bad = join(temp, 'bad.json');
	await writeFile(bad, JSON.stringify({ close: 'ph:no-such-icon' }));

	await expect(
		generate({ config: bad, module: join(temp, 'bad'), assets: join(temp, 'bad') })
	).rejects.toThrow('close: unknown icon "ph:no-such-icon"');
});
