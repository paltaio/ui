import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appearanceFiles } from './appearance.ts';
import { modifiersOf } from './json.ts';
import { readSteps } from './resolver.ts';
import type { ApplyAppearance, ModifierMap, ReadAppearance } from './types.ts';

const files = await appearanceFiles(
	modifiersOf(await readSteps(join(import.meta.dir, '../src/palta.resolver.json')))
);

const KEY = 'app.appearance';

interface StorageLike {
	getItem(key: string): string | null;
}

const stored = (value: string | null): StorageLike => ({
	getItem: (key) => (key === KEY ? value : null)
});

/** The parts of the DOM the appearance code touches. */
function fakeDom() {
	const attributes = new Map<string, string>();
	const classes = new Set<string>();
	const links: { rel: string; href: string }[] = [];
	const frames = new Map<number, () => void>();
	let lastFrame = 0;
	const document = {
		head: {
			querySelectorAll: () => links.map((link) => ({ getAttribute: () => link.href })),
			append: (link: { rel: string; href: string }) => links.push(link)
		},
		createElement: () => ({ rel: '', href: '' })
	};
	const root = {
		ownerDocument: document,
		style: { colorScheme: '' },
		classList: {
			add: (name: string) => classes.add(name),
			remove: (name: string) => classes.delete(name)
		},
		getAttribute: (name: string) => attributes.get(name) ?? null,
		setAttribute: (name: string, value: string) => attributes.set(name, value),
		toggleAttribute: (name: string, on: boolean) =>
			on ? attributes.set(name, '') : attributes.delete(name)
	};
	const requestAnimationFrame = (callback: () => void) => {
		frames.set(++lastFrame, callback);
		return lastFrame;
	};
	const cancelAnimationFrame = (id: number) => frames.delete(id);
	const nextFrame = () => {
		const due = [...frames.values()];
		frames.clear();
		for (const callback of due) callback();
	};
	return {
		attributes,
		classes,
		links,
		root,
		document,
		requestAnimationFrame,
		cancelAnimationFrame,
		nextFrame
	};
}

type FakeRoot = ReturnType<typeof fakeDom>['root'];
type Apply = ApplyAppearance<ModifierMap>;

/** The generated module, typed by the signatures its declarations use, with a fake root. */
interface AppearanceModule {
	modifiers: ModifierMap;
	readAppearance: ReadAppearance<ModifierMap>;
	applyAppearance: (
		root: FakeRoot,
		...rest: Parameters<Apply> extends [unknown, ...infer R] ? R : never
	) => ReturnType<Apply>;
}

const DEFAULTS = {
	'data-theme': 'carbon',
	'data-accent': 'neutral',
	'data-density': 'comfortable',
	'data-font': 'instrument'
};

describe('prepaint.js', () => {
	function run(storage: StorageLike, fontsHref: unknown = '/fonts') {
		const dom = fakeDom();
		const prepaint = new Function(
			'document',
			'localStorage',
			'requestAnimationFrame',
			'cancelAnimationFrame',
			`${files['prepaint.js']}\nreturn paltaPrepaint;`
		)(
			{ ...dom.document, documentElement: dom.root },
			storage,
			dom.requestAnimationFrame,
			dom.cancelAnimationFrame
		);
		prepaint(KEY, fontsHref);
		return {
			attributes: Object.fromEntries(dom.attributes),
			links: dom.links,
			colorScheme: dom.root.style.colorScheme
		};
	}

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

	test('applies a saved theme other than the default', () => {
		const result = run(stored(JSON.stringify({ theme: 'graphite' })));
		expect(result.attributes).toEqual({ ...DEFAULTS, 'data-theme': 'graphite' });
		expect(result.colorScheme).toBe('dark');
	});

	test('falls back to the defaults on corrupt storage', () => {
		expect(run(stored('{not json')).attributes).toEqual(DEFAULTS);
		expect(run(stored('42')).attributes).toEqual(DEFAULTS);
	});

	test('falls back per modifier on unknown values', () => {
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

	test('takes a stylesheet URL per font context', () => {
		const onest = stored(JSON.stringify({ font: 'onest' }));
		expect(run(onest, { onest: '/assets/onest-1a2b.css' }).links[0].href).toBe(
			'/assets/onest-1a2b.css'
		);
		expect(run(onest, { figtree: '/assets/figtree.css' }).links).toEqual([]);
	});
});

describe('appearance.js', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'palta-appearance-'));
	afterAll(() => rm(dir, { recursive: true, force: true }));
	await Bun.write(join(dir, 'appearance.js'), files['appearance.js']);
	const { applyAppearance, modifiers, readAppearance }: AppearanceModule = await import(
		join(dir, 'appearance.js')
	);

	function setup() {
		const dom = fakeDom();
		const { requestAnimationFrame, cancelAnimationFrame } = dom;
		Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame });
		return dom;
	}

	test('exports the modifiers of tokens.json', () => {
		expect(modifiers.font).toEqual({
			contexts: ['instrument', 'onest', 'figtree'],
			default: 'instrument',
			stylesheets: true
		});
		expect(modifiers.theme.schemes).toEqual({ carbon: 'dark', graphite: 'dark' });
	});

	test('applies an appearance and returns it with the defaults filled in', () => {
		const dom = setup();
		const applied = applyAppearance(
			dom.root,
			{ density: 'compact', font: 'onest', reducedMotion: true },
			{ fontsHref: '/fonts' }
		);
		expect(applied).toEqual({
			theme: 'carbon',
			accent: 'neutral',
			density: 'compact',
			font: 'onest',
			reducedMotion: true
		});
		expect(Object.fromEntries(dom.attributes)).toEqual({
			...DEFAULTS,
			'data-density': 'compact',
			'data-font': 'onest',
			'data-rm': ''
		});
		expect(dom.root.style.colorScheme).toBe('dark');
	});

	test('links each font stylesheet once', () => {
		const dom = setup();
		for (const font of ['onest', 'figtree', 'onest', 'instrument']) {
			applyAppearance(dom.root, { font }, { fontsHref: '/fonts' });
		}
		expect(dom.links.map((link) => link.href)).toEqual(['/fonts/onest.css', '/fonts/figtree.css']);
	});

	test('removes data-rm when reduced motion is off', () => {
		const dom = setup();
		applyAppearance(dom.root, { reducedMotion: true }, { fontsHref: '/fonts' });
		applyAppearance(dom.root, {}, { fontsHref: '/fonts' });
		expect(dom.attributes.has('data-rm')).toBe(false);
	});

	test('turns on palta-theme-swap for two frames when the theme changes', () => {
		const dom = setup();
		applyAppearance(dom.root, {}, { fontsHref: '/fonts' });
		expect(dom.classes.size).toBe(0);
		applyAppearance(dom.root, { theme: 'graphite' }, { fontsHref: '/fonts' });
		expect(dom.attributes.get('data-theme')).toBe('graphite');
		expect(dom.classes.has('palta-theme-swap')).toBe(true);
		dom.nextFrame();
		expect(dom.classes.has('palta-theme-swap')).toBe(true);
		dom.nextFrame();
		expect(dom.classes.has('palta-theme-swap')).toBe(false);
	});

	test('keeps palta-theme-swap for two frames after the last of overlapping theme changes', () => {
		const dom = setup();
		dom.root.setAttribute('data-theme', 'other');
		applyAppearance(dom.root, {}, { fontsHref: '/fonts' });
		dom.nextFrame();
		dom.root.setAttribute('data-theme', 'other');
		applyAppearance(dom.root, {}, { fontsHref: '/fonts' });
		dom.nextFrame();
		expect(dom.classes.has('palta-theme-swap')).toBe(true);
		dom.nextFrame();
		expect(dom.classes.has('palta-theme-swap')).toBe(false);
	});

	test('leaves palta-theme-swap off when only other modifiers change', () => {
		const dom = setup();
		applyAppearance(dom.root, {}, { fontsHref: '/fonts' });
		applyAppearance(dom.root, { density: 'compact', font: 'figtree' }, { fontsHref: '/fonts' });
		expect(dom.classes.size).toBe(0);
	});

	test('reads and validates the saved appearance', () => {
		Object.assign(globalThis, {
			localStorage: stored(
				JSON.stringify({ density: 'compact', font: 'serif', reducedMotion: true })
			)
		});
		expect(readAppearance(KEY)).toEqual({
			theme: 'carbon',
			accent: 'neutral',
			density: 'compact',
			font: 'instrument',
			reducedMotion: true
		});
	});
});
