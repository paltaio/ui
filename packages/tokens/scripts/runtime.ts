// Browser code shipped in `dist/appearance.js` and `dist/prepaint.js`. Both define `modifiers`
// ahead of it, so it imports nothing but types.
import type { ApplyAppearance, ApplyOptions, ModifierMap, ReadAppearance } from './types.ts';

declare const modifiers: ModifierMap;

const THEME_SWAP = 'palta-theme-swap';

/** The pending frame that removes the theme swap class, per root. */
const swaps = new WeakMap<HTMLElement, number>();

interface Resolved {
	contexts: Record<string, string>;
	reducedMotion: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

function resolve(appearance: Readonly<Record<string, unknown>>): Resolved {
	const contexts: Record<string, string> = {};
	for (const name in modifiers) {
		const value = appearance[name];
		const { contexts: allowed, default: fallback } = modifiers[name];
		contexts[name] = typeof value === 'string' && allowed.includes(value) ? value : fallback;
	}
	return { contexts, reducedMotion: appearance.reducedMotion === true };
}

function sheetHref(
	fontsHref: ApplyOptions<ModifierMap>['fontsHref'],
	context: string
): string | undefined {
	return typeof fontsHref === 'string'
		? `${fontsHref.replace(/\/+$/, '')}/${context}.css`
		: fontsHref[context];
}

function linkStylesheet(document: Document, href: string) {
	for (const link of document.head.querySelectorAll('link[rel="stylesheet"]')) {
		if (link.getAttribute('href') === href) return;
	}
	const link = document.createElement('link');
	link.rel = 'stylesheet';
	link.href = href;
	document.head.append(link);
}

export const readAppearance: ReadAppearance<ModifierMap> = (storageKey) => {
	let saved: unknown = null;
	try {
		saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
	} catch {
		// Blocked storage and invalid JSON leave every default in place.
	}
	const { contexts, reducedMotion } = resolve(isRecord(saved) ? saved : {});
	return { ...contexts, reducedMotion };
};

function swapTheme(root: HTMLElement) {
	const pending = swaps.get(root);
	if (pending !== undefined) cancelAnimationFrame(pending);
	root.classList.add(THEME_SWAP);
	swaps.set(
		root,
		requestAnimationFrame(() => {
			swaps.set(
				root,
				requestAnimationFrame(() => {
					swaps.delete(root);
					root.classList.remove(THEME_SWAP);
				})
			);
		})
	);
}

export const applyAppearance: ApplyAppearance<ModifierMap> = (root, appearance, { fontsHref }) => {
	const { contexts, reducedMotion } = resolve(appearance);
	const changesColors = Object.entries(contexts).some(([name, context]) => {
		const current = root.getAttribute(`data-${name}`);
		const colors = modifiers[name].schemes !== undefined || name === 'accent';
		return colors && current !== null && current !== context;
	});
	if (changesColors) swapTheme(root);
	for (const [name, context] of Object.entries(contexts)) {
		const modifier = modifiers[name];
		root.setAttribute(`data-${name}`, context);
		const scheme = modifier.schemes?.[context];
		if (scheme) root.style.colorScheme = scheme;
		const href =
			modifier.stylesheets && context !== modifier.default && sheetHref(fontsHref, context);
		if (href) linkStylesheet(root.ownerDocument, href);
	}
	root.toggleAttribute('data-rm', reducedMotion);
	return { ...contexts, reducedMotion };
};
