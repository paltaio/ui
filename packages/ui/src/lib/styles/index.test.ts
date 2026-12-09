import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { transform, type Selector, type SelectorComponent } from 'lightningcss';
import { expect, test } from 'vitest';

const imports = [
	...readFileSync(join(import.meta.dirname, 'index.css'), 'utf8').matchAll(/@import '([^']+)';/g)
].map((match) => match[1]);

/** State attribute toggled on high ancestors such as `Sidebar.Root`. */
const rootStateAttr = 'data-state';

/** Classes and table tags that appear across whole pages. */
const broadClasses = new Set(['palta-icon']);
const broadTags = new Set(['td', 'th']);

function splitCompounds(selector: Selector): SelectorComponent[][] {
	const compounds: SelectorComponent[][] = [[]];
	for (const part of selector) {
		if (part.type === 'combinator') compounds.push([]);
		else compounds.at(-1)!.push(part);
	}
	return compounds;
}

function hasRootStateAttr(parts: SelectorComponent[]): boolean {
	for (const part of parts) {
		if (part.type === 'attribute' && part.name === rootStateAttr) return true;
		if (part.type === 'pseudo-class' && 'selectors' in part && Array.isArray(part.selectors)) {
			for (const entry of part.selectors) {
				if (hasRootStateAttr(Array.isArray(entry) ? entry : [entry])) return true;
			}
		}
	}
	return false;
}

function isScopedSubject(compound: SelectorComponent[]): boolean {
	for (const part of compound) {
		if (part.type === 'class' && !broadClasses.has(part.name)) return true;
		if (part.type === 'id' || part.type === 'attribute') return true;
		if (part.type === 'type' && !broadTags.has(part.name)) return true;
		if (
			part.type === 'pseudo-class' &&
			(part.kind === 'is' || part.kind === 'where') &&
			part.selectors.length > 0 &&
			part.selectors.every((nested) => isScopedSubject(splitCompounds(nested).at(-1)!))
		) {
			return true;
		}
	}
	return false;
}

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

test('data-state ancestor selectors never target broad or unscoped descendants', () => {
	const violations: string[] = [];
	for (const file of imports) {
		const path = join(import.meta.dirname, file);
		transform({
			filename: file,
			code: readFileSync(path),
			visitor: {
				Selector(selector) {
					const compounds = splitCompounds(selector);
					if (compounds.length < 2) return;
					const ancestors = compounds.slice(0, -1);
					const subject = compounds.at(-1)!;
					if (ancestors.some(hasRootStateAttr) && !isScopedSubject(subject)) {
						violations.push(`${file}: ${JSON.stringify(selector)}`);
					}
				}
			}
		});
	}
	expect(violations).toEqual([]);
});
