import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { breakpoints } from '@paltaio/ui-tokens/breakpoints';
import { expect, test } from 'vitest';

const lib = join(import.meta.dirname, '..');

const files = readdirSync(lib, { recursive: true, encoding: 'utf8' }).filter((file) =>
	file.endsWith('.css')
);
const values = new Set<string>(Object.values(breakpoints));

/**
 * Each length compared with a width in the conditions of the at-rules `rule` matches, as
 * `file:line length`.
 */
function queryWidths(file: string, rule: RegExp): string[] {
	const found: string[] = [];
	const css = readFileSync(join(lib, file), 'utf8');
	for (const query of css.matchAll(rule)) {
		const line = css.slice(0, query.index).split('\n').length;
		const lengths = query[1].matchAll(
			/(?:\b(?:min-|max-)?(?:inline-size|width)\s*(?::|[<>]=?|=)\s*([\d.]+[a-z]+))|(?:([\d.]+[a-z]+)\s*[<>]=?\s*(?:inline-size|width)\b)/g
		);
		for (const [, after, before] of lengths) found.push(`${file}:${line} ${after ?? before}`);
	}
	return found;
}

test('every viewport width in a library media query is a breakpoint token', () => {
	expect(files.length).toBeGreaterThan(0);

	const stray = files
		.flatMap((file) => queryWidths(file, /@media([^{]*)\{/g))
		.filter((entry) => !values.has(entry.split(' ')[1]));
	expect(stray).toEqual([]);
});

test('every width in a container query on a table frame is a breakpoint token', () => {
	const widths = files.flatMap((file) =>
		queryWidths(file, /@container\s+palta-table(?![\w-])([^{]*)\{/g)
	);
	expect(widths.length).toBeGreaterThan(0);
	expect(widths.filter((entry) => !values.has(entry.split(' ')[1]))).toEqual([]);
});
