// Removes side-effect CSS imports from the emitted declarations. The types do not depend on
// them, and TypeScript rejects them (TS2882) in projects without bundler types for CSS.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = join(import.meta.dirname, '../dist');
const cssImport = /^import ['"][^'"]+\.css['"];\r?\n/gm;

for (const entry of await readdir(dist, { recursive: true })) {
	if (!entry.endsWith('.d.ts')) continue;
	const path = join(dist, entry);
	const source = await readFile(path, 'utf8');
	const stripped = source.replace(cssImport, '');
	if (stripped !== source) await writeFile(path, stripped);
}
