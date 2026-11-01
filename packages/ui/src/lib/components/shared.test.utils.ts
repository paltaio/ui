import { expect, onTestFinished } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import type { IconData } from '../icons/types.js';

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

/** The element of a part, by its `data-slot`, inside the page. */
export function slot(name: string) {
	const node = document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!node) throw new Error(`no element has data-slot="${name}"`);
	return node;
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
