import { expect, onTestFinished } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';

export const trigger = () => page.getByRole('button', { name: 'Actions' });
export const menu = (name = 'Actions') => page.getByRole('menu', { name });
export const content = () => page.getByTestId('content');
export const sub = () => page.getByTestId('sub');
export const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
export const checkbox = (name: string) => page.getByRole('menuitemcheckbox', { name });
export const chosen = () => page.getByTestId('chosen');
export const start = () => page.getByRole('textbox', { name: 'Start' });

export const at = (locator: Locator, x = 0.5, y = 0.5) => ({ selector: locator.selector, x, y });
export const box = (locator: Locator) => locator.element().getBoundingClientRect();
export const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
export async function press(locator: Locator, x = 0.5, y = 0.5) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(locator, x, y), button: 'down' });
	await commands.mouse({ button: 'up' });
}

/** Moves focus from the first field to the trigger. */
export async function tab() {
	await start().click();
	await userEvent.tab();
	await expect.element(trigger()).toHaveFocus();
}

export const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

export const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);

export const scale = (element: Element) => {
	const value = getComputedStyle(element).scale;
	return value === 'none' ? 1 : parseFloat(value);
};
