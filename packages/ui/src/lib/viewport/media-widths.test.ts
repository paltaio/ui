import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { breakpoints } from '@paltaio/tokens/breakpoints';
import { expect, test } from 'vitest';

const lib = join(import.meta.dirname, '..');

/** Each length compared with the viewport width in a media query, as `file:line length`. */
function mediaWidths(file: string): string[] {
	const found: string[] = [];
	const css = readFileSync(join(lib, file), 'utf8');
	for (const query of css.matchAll(/@media([^{]*)\{/g)) {
		const line = css.slice(0, query.index).split('\n').length;
		const lengths = query[1].matchAll(
			/(?:\b(?:min-|max-)?width\s*(?::|[<>]=?|=)\s*([\d.]+[a-z]+))|(?:([\d.]+[a-z]+)\s*[<>]=?\s*width\b)/g
		);
		for (const [, after, before] of lengths) found.push(`${file}:${line} ${after ?? before}`);
	}
	return found;
}

test('every viewport width in a library media query is a breakpoint token', () => {
	const files = readdirSync(lib, { recursive: true, encoding: 'utf8' }).filter((file) =>
		file.endsWith('.css')
	);
	expect(files.length).toBeGreaterThan(0);

	const values = new Set(Object.values(breakpoints));
	const stray = files.flatMap(mediaWidths).filter((entry) => !values.has(entry.split(' ')[1]));
	expect(stray).toEqual([]);
});
