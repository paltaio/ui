import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const imports = [
	...readFileSync(join(import.meta.dirname, 'index.css'), 'utf8').matchAll(/@import '([^']+)';/g)
].map((match) => match[1]);

test('imports base first', () => {
	expect(imports[0]).toBe('./base.css');
});

test('imports exactly the component stylesheets', () => {
	const components = join(import.meta.dirname, '../components');
	const styles = readdirSync(components, { recursive: true, encoding: 'utf8' })
		.filter((path) => path.endsWith('.css'))
		.map((path) => `../components/${path}`)
		.sort();
	expect(imports.slice(1).sort()).toEqual(styles);
});
