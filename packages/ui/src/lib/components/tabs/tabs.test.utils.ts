import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { literal } from '../shared.test.utils.js';

/** A tab by its label, alone or followed by the words of a count or a dot. */
export const tab = (name: string) =>
	page.getByRole('tab', { name: new RegExp(`^${literal(name)}(?: ?,.*)?$`) });

export const list = () => page.getByRole('tablist');

/** The viewport of the scroll area around the tab list. */
export function listViewport() {
	const node = list().element().closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!node) throw new Error('the list does not scroll');
	return node;
}
export const state = () => page.getByTestId('state');

export function indicator() {
	const node = list().element().querySelector<HTMLElement>('[data-slot="tabs-indicator"]');
	if (!node) throw new Error('the list renders no indicator');
	return node;
}

/** The close mark inside a tab. */
export function mark(name: string) {
	const node = tab(name).element().querySelector<HTMLElement>('[data-slot="tabs-close"]');
	if (!node) throw new Error(`${name} renders no close mark`);
	return node;
}

/** The close button for screen readers, or null while there is none. */
export const closeButton = () =>
	document.querySelector<HTMLButtonElement>('[data-slot="tabs-close-button"]');

/** Moves focus into the harness from its first field, so Tab starts from a known place. */
export async function tabIn() {
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
}

export const rect = (node: Element) => node.getBoundingClientRect();

/**
 * The farthest, in pixels, that an edge of the indicator is from where it belongs: on the tab, or
 * for a line, along its bottom 2px. Layout offsets are whole pixels, so up to one is in place.
 */
export function offset(name: string, line: boolean) {
	const box = rect(indicator());
	const target = rect(tab(name).element());
	const top = line ? target.bottom - 2 : target.top;
	return Math.max(
		Math.abs(box.left - target.left),
		Math.abs(box.right - target.right),
		Math.abs(box.top - top),
		Math.abs(box.bottom - target.bottom)
	);
}

export const expectUnder = (name: string) => expect.poll(() => offset(name, true)).toBeLessThan(1);
export const expectOn = (name: string) => expect.poll(() => offset(name, false)).toBeLessThan(1);

/**
 * Waits for the glide pill's edges, which the list writes as pixels from its start, to rest on the
 * tab. The pill is one element as long as the track, so its box says nothing of where it is.
 */
export async function expectPillOn(name: string) {
	const node = tab(name).element() as HTMLElement;
	const edges = () =>
		['start', 'end'].map((edge) =>
			parseFloat(getComputedStyle(indicator()).getPropertyValue(`--palta-tabs-pill-${edge}`))
		);
	await expect.poll(edges).toEqual([node.offsetLeft, node.offsetLeft + node.offsetWidth]);
}

/** The transitions running on the indicator. */
export const transitions = () => indicator().getAnimations() as CSSTransition[];

/** The count or dot after a tab's label, or null while it shows neither. */
export const tabMark = (name: string) =>
	tab(name).element().querySelector<HTMLElement>('[data-slot="tabs-mark"]');
