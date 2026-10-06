import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { modifiersOf } from './json.ts';
import { prepaintSource } from './prepaint.ts';
import { readSteps } from './resolver.ts';

const source = prepaintSource(
	modifiersOf(await readSteps(join(import.meta.dir, '../src/palta.resolver.json')))
);

const KEY = 'app.appearance';

interface StorageLike {
	getItem(key: string): string | null;
}

const stored = (value: string | null): StorageLike => ({
	getItem: (key) => (key === KEY ? value : null)
});

function run(storage: StorageLike, fontsHref = '/fonts') {
	const attributes: Record<string, string> = {};
	const links: { rel: string; href: string }[] = [];
	const root = {
		style: { colorScheme: '' },
		setAttribute: (name: string, value: string) => {
			attributes[name] = value;
		}
	};
	const document = {
		documentElement: root,
		head: { append: (link: { rel: string; href: string }) => links.push(link) },
		createElement: () => ({ rel: '', href: '' })
	};
	const prepaint = new Function('document', 'localStorage', `${source}\nreturn paltaPrepaint;`)(
		document,
		storage
	);
	prepaint(KEY, fontsHref);
	return { attributes, links, colorScheme: root.style.colorScheme };
}

const DEFAULTS = {
	'data-theme': 'graphite',
	'data-accent': 'neutral',
	'data-density': 'comfortable',
	'data-font': 'instrument'
};

test('applies the defaults when nothing is saved', () => {
	expect(run(stored(null))).toEqual({ attributes: DEFAULTS, links: [], colorScheme: 'dark' });
});

test('applies a saved choice and links the font stylesheet', () => {
	const result = run(
		stored(JSON.stringify({ density: 'compact', font: 'onest', reducedMotion: true }))
	);
	expect(result.attributes).toEqual({
		...DEFAULTS,
		'data-density': 'compact',
		'data-font': 'onest',
		'data-rm': ''
	});
	expect(result.links).toEqual([{ rel: 'stylesheet', href: '/fonts/onest.css' }]);
});

test('falls back to the defaults on corrupt storage', () => {
	expect(run(stored('{not json')).attributes).toEqual(DEFAULTS);
	expect(run(stored('42')).attributes).toEqual(DEFAULTS);
});

test('falls back per axis on unknown values', () => {
	const result = run(
		stored(JSON.stringify({ theme: 'forest', density: 'compact', reducedMotion: 'yes' }))
	);
	expect(result.attributes).toEqual({ ...DEFAULTS, 'data-density': 'compact' });
	expect(result.colorScheme).toBe('dark');
});

test('falls back to the defaults when storage access throws', () => {
	const blocked = {
		getItem: () => {
			throw new DOMException('denied', 'SecurityError');
		}
	};
	expect(run(blocked)).toEqual({ attributes: DEFAULTS, links: [], colorScheme: 'dark' });
});

test('joins the fonts URL without doubling slashes', () => {
	const onest = stored(JSON.stringify({ font: 'onest' }));
	expect(run(onest, '/').links[0].href).toBe('/onest.css');
	expect(run(onest, '/assets/fonts/').links[0].href).toBe('/assets/fonts/onest.css');
});
