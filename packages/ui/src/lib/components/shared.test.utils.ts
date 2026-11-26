import { expect, onTestFinished } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import type { IconData } from '../icons/types.js';
import type { Point } from '../overlay/floating.svelte.js';

/** The first field of a harness, before the component under test. */
export const start = () => page.getByRole('textbox', { name: 'Start' });

/** A point of an element's box, given as fractions of it, as the `mouse` command takes it. */
export const at = (locator: Locator, x = 0.5, y = 0.5) => ({ selector: locator.selector, x, y });

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
export async function press(locator: Locator, x = 0.5, y = 0.5) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(locator, x, y), button: 'down' });
	await commands.mouse({ button: 'up' });
}

/**
 * Pastes `text` from the clipboard, as the browser does: copies it from a selected textarea, runs
 * `target` to put focus where the paste goes, and pastes. No `pasteText` of another test file runs
 * between the copy and the paste.
 */
export async function pasteText(text: string, target: () => void | Promise<void>) {
	const hold = await commands.holdClipboard();
	try {
		const source = document.createElement('textarea');
		source.value = text;
		document.body.append(source);
		source.focus();
		source.select();
		await userEvent.copy();
		source.remove();
		await target();
		await userEvent.paste();
	} finally {
		await commands.releaseClipboard(hold);
	}
}

/** Text with the characters a regular expression gives a meaning escaped, to match as it is. */
export const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The name of a tab or link labeled `label` that reads `words` after it. The words are a box apart
 * from the label, so an engine may put a space before their comma.
 */
export const named = (label: string, words: string) =>
	new RegExp(`^${literal(label)} ?, ${literal(words)}$`);

/** The element of a part, by its `data-slot`, inside the page. */
export function slot(name: string) {
	const node = document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!node) throw new Error(`no element has data-slot="${name}"`);
	return node;
}

/** The first text node in `region` that holds text, as the node a status region reads out. */
export function messageNode(region: Element) {
	const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (node.textContent?.trim()) return node;
	}
	return null;
}

/** The markup of an icon as the browser serializes it, to compare with a rendered `svg`. */
export function markup(icon: IconData) {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.innerHTML = icon.body;
	return svg.innerHTML;
}

export const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

/** Moves focus from the first field to `target`. */
export async function tab(target: Locator) {
	await start().click();
	await userEvent.tab();
	await expect.element(target).toHaveFocus();
}

/**
 * Moves the mouse onto the first field, if one is rendered, so the next harness does not render
 * under it.
 */
export async function parkMouse() {
	if (start().query()) await commands.mouse({ to: at(start()) });
}

/** Hovers the first field, if one is rendered, scrolling it into view first. */
export async function hoverStart() {
	const field = start();
	if (field.query()) await field.hover({ force: true });
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** Waits for `count` animation frames. */
export async function frames(count: number) {
	for (let i = 0; i < count; i++) await frame();
}

/** The middle of an element's box, in whole pixels. */
export function middle(el: Element): Point {
	const r = el.getBoundingClientRect();
	return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
}

/**
 * For each side of `el`, whether the point `distance` pixels outside the middle of that side, or
 * inside it when negative, hits `el` or an element inside it. Chromium and WebKit hit a box from up
 * to 1px before its top or left edge, so a point meant to miss lies a whole pixel or more out.
 */
export function hitsAround(el: Element, distance: number) {
	const r = el.getBoundingClientRect();
	const x = r.left + r.width / 2;
	const y = r.top + r.height / 2;
	const hits = (px: number, py: number) => el.contains(document.elementFromPoint(px, py));
	return {
		top: hits(x, r.top - distance),
		right: hits(r.right + distance, y),
		bottom: hits(x, r.bottom + distance),
		left: hits(r.left - distance, y)
	};
}

/** Every side true, or every side false, as `hitsAround` reports them. */
export const allSides = (hit: boolean) => ({ top: hit, right: hit, bottom: hit, left: hit });

/** Dispatches a pointer event at a point and returns false when a listener prevented it. */
export function pointer(target: Element, type: string, at: Point, init: PointerEventInit = {}) {
	return target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			pointerId: 1,
			isPrimary: true,
			clientX: at.x,
			clientY: at.y,
			...init
		})
	);
}

export const rightButton: PointerEventInit = { pointerType: 'mouse', button: 2, buttons: 2 };

/** A right press, then the `contextmenu` the engine fires on it; false when it was prevented. */
export function rightClick(target: Element, at: Point = middle(target)) {
	pointer(target, 'pointerdown', at, rightButton);
	return pointer(target, 'contextmenu', at, rightButton);
}

/** Right-clicks the middle of `target` and waits for focus on the context menu named `name`. */
export async function openContextMenu(target: Element, name: string) {
	rightClick(target);
	await expect.element(page.getByRole('menu', { name })).toHaveFocus();
}

/** The edge color of an open context menu's target, as `el`, an area or a cell in one, reads it. */
export function targetEdge(el: Element) {
	const edge = getComputedStyle(el).getPropertyValue('--palta-context-menu-target-edge').trim();
	expect(edge, 'the area sets --palta-context-menu-target-edge').not.toBe('');
	return edge;
}
