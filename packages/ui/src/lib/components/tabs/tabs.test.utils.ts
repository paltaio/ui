import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';

export const tab = (name: string) => page.getByRole('tab', { name });
export const list = () => page.getByRole('tablist');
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

/** The transitions running on the indicator. */
export const transitions = () => indicator().getAnimations() as CSSTransition[];
