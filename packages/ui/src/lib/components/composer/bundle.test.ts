// Reads the package's build output: run the root build first.
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';
import { expect, test } from 'vitest';

const root = join(import.meta.dirname, '../../../..');
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** The file an export of the package points to, as a bundler with the svelte condition picks it. */
function entry(subpath: string) {
	const target = manifest.exports[subpath];
	if (!target) throw new Error(`package.json exports nothing at "${subpath}"`);
	return join(root, typeof target === 'string' ? target : (target.svelte ?? target.default));
}

const specifiers = (code: string) =>
	[...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map((match) => match[1]);

/** The package names imported anywhere in the module graph of `start`. */
function bareImports(start: string) {
	const seen = new Set<string>();
	const bare = new Set<string>();
	const queue = [start];
	for (let file = queue.pop(); file; file = queue.pop()) {
		if (seen.has(file) || !/\.(js|svelte)$/.test(file)) continue;
		seen.add(file);
		for (const spec of specifiers(readFileSync(file, 'utf8'))) {
			if (spec.startsWith('.')) queue.push(resolve(dirname(file), spec));
			else bare.add(spec);
		}
	}
	return [...bare];
}

/** The minified JS that Vite's production build makes of `files`, from `entry.js`, gzip -9. */
async function gzipped(files: Record<string, string>) {
	const dir = await mkdtemp(join(tmpdir(), 'palta-composer-size-'));
	try {
		for (const [name, code] of Object.entries(files)) await writeFile(join(dir, name), code);
		const result = await build({
			configFile: false,
			logLevel: 'silent',
			root: dir,
			mode: 'production',
			plugins: [svelte()],
			build: { write: false, minify: true, rollupOptions: { input: join(dir, 'entry.js') } }
		});
		const outputs = (Array.isArray(result) ? result : [result]) as {
			output: { type: string; code?: string }[];
		}[];
		return outputs
			.flatMap(({ output }) => output)
			.filter((chunk) => chunk.type === 'chunk')
			.reduce((sum, chunk) => sum + gzipSync(chunk.code ?? '', { level: 9 }).length, 0);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

/** An entry that keeps every export of each module it imports. */
const keepAll = (...modules: string[]) =>
	modules
		.map((path, i) => `import * as m${i} from ${JSON.stringify(path)};\nconsole.log(m${i});\n`)
		.join('');

const labelExports = [
	'Label',
	'LabelText',
	'emptyValue',
	'fromPlainText',
	'isComposerValue',
	'normalize',
	'toPlainText'
];

/**
 * The main entry with absolute import paths, less the named exports in `names`, and the names it
 * found and left out.
 */
function mainWithout(names: string[]) {
	const file = entry('.');
	const removed: string[] = [];
	const code = readFileSync(file, 'utf8')
		.replace(/(['"])(\.\.?\/[^'"]+)\1/g, (_, _quote, spec: string) =>
			JSON.stringify(resolve(dirname(file), spec))
		)
		.replace(/export\s*\{([^}]*)\}\s*from\s*("[^"]+")\s*;?/g, (_, list: string, from: string) => {
			const kept = list
				.split(',')
				.map((spec) => spec.trim())
				.filter(Boolean)
				.filter((spec) => {
					const name = spec.split(/\s+as\s+/).at(-1) ?? spec;
					if (!names.includes(name)) return true;
					removed.push(name);
					return false;
				});
			return kept.length > 0 ? `export { ${kept.join(', ')} } from ${from};` : '';
		});
	return { code, removed: removed.sort() };
}

test('the main entry imports no ProseMirror module, and the composer subpath brings the engine', () => {
	expect(bareImports(entry('.')).filter((name) => name.startsWith('prosemirror-'))).toEqual([]);
	expect(bareImports(entry('./composer'))).toContain('prosemirror-view');
});

test('the composer subpath adds at most 75 KiB of gzipped JS to a page that imports the main entry', async () => {
	const main = await gzipped({ 'entry.js': keepAll(entry('.')) });
	const both = await gzipped({ 'entry.js': keepAll(entry('.'), entry('./composer')) });
	expect(both - main).toBeLessThanOrEqual(75 * 1024);
}, 300_000);

test('Label, LabelText and the value helpers add at most 3 KiB of gzipped JS to the main entry', async () => {
	const full = mainWithout([]);
	const without = mainWithout(labelExports);
	expect(without.removed).toEqual(labelExports);

	const withLabels = await gzipped({ 'main.js': full.code, 'entry.js': keepAll('./main.js') });
	const withoutLabels = await gzipped({
		'main.js': without.code,
		'entry.js': keepAll('./main.js')
	});
	expect(withLabels - withoutLabels).toBeLessThanOrEqual(3 * 1024);
}, 300_000);
