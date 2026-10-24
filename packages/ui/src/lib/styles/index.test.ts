import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const imports = [
	...readFileSync(join(import.meta.dirname, 'index.css'), 'utf8').matchAll(/@import '([^']+)';/g)
].map((match) => match[1]);

test('imports base first', () => {
	expect(imports[0]).toBe('./base.css');
});

test('imports exactly the overlay, motion and component stylesheets', () => {
	const sheets = (dir: string) =>
		readdirSync(join(import.meta.dirname, '..', dir), { recursive: true, encoding: 'utf8' })
			.filter((path) => path.endsWith('.css'))
			.map((path) => `../${dir}/${path}`);
	expect(imports.slice(1).sort()).toEqual(
		[...sheets('overlay'), ...sheets('motion'), ...sheets('components')].sort()
	);
});
