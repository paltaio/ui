import { expect } from 'vitest';
import { frames } from '#lib/components/shared.test.utils.js';
import index from '../lib/styles/index.css?raw';

/**
 * The library's stylesheets in the page, in document order. Under Vite's dev server each source
 * file the components import is a `style` element of its own.
 */
function librarySheets() {
	return [...document.querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]')].filter(
		(style) => style.dataset.viteDevId?.includes('/src/lib/')
	);
}

const sheetName = (style: HTMLStyleElement) =>
	style.dataset.viteDevId?.replace(/^.*\/src\/lib\//, '') ?? '?';

const indexOrder = [...index.matchAll(/^@import '([^']+)';$/gm)].map(([, path]) =>
	new URL(path, 'http://lib/styles/').pathname.slice(1)
);

/** The position of a stylesheet in styles/index.css, or after all of them for one it does not import. */
const rank = (style: HTMLStyleElement) => {
	const at = indexOrder.indexOf(sheetName(style));
	return at === -1 ? indexOrder.length : at;
};

const inIndexOrder = (sheets: HTMLStyleElement[]) => sheets.toSorted((a, b) => rank(a) - rank(b));

/**
 * Puts the library's stylesheets in `order`, in the places they hold in the page, so other
 * stylesheets keep theirs. Each file keeps its own rule order.
 */
function arrange(order: HTMLStyleElement[]) {
	const marks = librarySheets().map((style) => {
		const mark = document.createComment('');
		style.before(mark);
		return mark;
	});
	order.forEach((style, index) => marks[index].after(style));
	for (const mark of marks) mark.remove();
}

/**
 * Replaces `from` with `to` in every library stylesheet's text, and returns the function that puts
 * the text back.
 */
export function rewriteLibrarySheets(from: string, to: string) {
	const saved = librarySheets().map((style) => [style, style.textContent ?? ''] as const);
	for (const [style, text] of saved) style.textContent = text.replaceAll(from, to);
	return () => {
		for (const [style, text] of saved) style.textContent = text;
	};
}

/**
 * The properties to compare: every property a library rule declares, and the custom properties
 * that rules in more than one stylesheet declare. A custom property set in one file only cannot
 * change with the order of files.
 */
function comparedProperties() {
	const sheets = new Map<string, Set<HTMLStyleElement>>();
	const walk = (list: CSSRuleList, style: HTMLStyleElement) => {
		for (const rule of list) {
			if (rule instanceof CSSStyleRule) {
				for (const name of rule.style) {
					if (!sheets.has(name)) sheets.set(name, new Set());
					sheets.get(name)!.add(style);
				}
			}
			if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) walk(rule.cssRules, style);
		}
	};
	for (const style of librarySheets()) {
		if (style.sheet) walk(style.sheet.cssRules, style);
	}
	return [...sheets]
		.filter(([name, from]) => !name.startsWith('--') || from.size > 1)
		.map(([name]) => name);
}

interface Target {
	el: Element;
	pseudo: string;
}

/**
 * The elements of the page but those `skip` names, and their `::before` and `::after` that have
 * content.
 */
function targets(skip: (el: Element) => boolean): Target[] {
	const out: Target[] = [];
	const elements = [
		document.documentElement,
		document.body,
		...document.body.querySelectorAll(':not(script, style, template)')
	];
	for (const el of elements) {
		if (skip(el)) continue;
		out.push({ el, pseudo: '' });
		for (const pseudo of ['::before', '::after']) {
			const { content } = getComputedStyle(el, pseudo);
			if (content !== 'none' && content !== 'normal') out.push({ el, pseudo });
		}
	}
	return out;
}

const read = (list: Target[], names: string[]) =>
	list.map(({ el, pseudo }) => {
		const style = getComputedStyle(el, pseudo || null);
		return names.map((name) => style.getPropertyValue(name));
	});

// Animations longer than this, such as a toast's countdown, are held where they are: their end
// would change the page, as a toast that closes.
const longAnimation = 2000;

/**
 * Runs every transition and every short animation to its end and holds every longer animation,
 * endless ones at their start, until none is left running, so two reads of the page see no motion.
 */
async function settle() {
	for (let round = 0; round < 20; round++) {
		let running = 0;
		for (const animation of document.getAnimations()) {
			if (animation.playState !== 'running') continue;
			running++;
			const end = Number(animation.effect?.getComputedTiming().endTime);
			if (animation instanceof CSSTransition || end <= longAnimation) {
				animation.finish();
				continue;
			}
			if (end === Infinity) animation.currentTime = 0;
			animation.pause();
		}
		await document.fonts.ready;
		await frames(2);
		if (running === 0) return;
	}
	throw new Error('animations kept starting');
}

const elementName = (el: Element, pseudo: string) =>
	[el.localName, ...[...el.classList].map((name) => `.${name}`), pseudo].join('');

/**
 * Fails when any element of the page, or its `::before` or `::after`, computes another value for a
 * property with the library's stylesheets in the reverse of the order styles/index.css imports
 * them. A value that also differs when the page is read again in that order is not counted. `skip`
 * leaves out the elements it returns true for.
 */
export async function expectSameInReverse(
	what: string,
	{ skip = () => false }: { skip?: (el: Element) => boolean } = {}
) {
	const names = comparedProperties();
	const current = librarySheets();
	const ordered = inIndexOrder(current);
	let before: string[][], reversed: string[][], after: string[][];
	let list: Target[];
	try {
		arrange(ordered);
		await settle();
		list = targets(skip);
		before = read(list, names);
		arrange(ordered.toReversed());
		await settle();
		reversed = read(list, names);
		arrange(ordered);
		await settle();
		after = read(list, names);
	} finally {
		arrange(current);
	}

	const lines = list.flatMap(({ el, pseudo }, index) => {
		const diff = names.flatMap((name, i) => {
			const [a, b, c] = [before[index][i], reversed[index][i], after[index][i]];
			return a === c && a !== b ? [`${name}: ${a} -> ${b}`] : [];
		});
		return diff.length > 0 ? [`${elementName(el, pseudo)}: ${diff.join('; ')}`] : [];
	});
	expect.soft(lines, `${what}: changes with the stylesheets in reverse order`).toEqual([]);
}
