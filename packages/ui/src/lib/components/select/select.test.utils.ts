import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';

export const trigger = () => page.getByRole('combobox', { name: 'Region' });
export const listbox = () => page.getByRole('listbox');
export const content = () => page.getByTestId('content');
export const option = (name: string) => page.getByRole('option', { name, exact: true });
export const start = () => page.getByRole('textbox', { name: 'Start' });
export const value = () => page.getByTestId('value');

/** Moves focus from the first field to the trigger. */
export async function tab() {
	await start().click();
	await userEvent.tab();
	await expect.element(trigger()).toHaveFocus();
}

/** Whether the option is the highlighted one: the trigger's active descendant. */
export async function highlighted(name: string) {
	const node = option(name).element();
	await expect.element(trigger()).toHaveAttribute('aria-activedescendant', node.id);
	await expect.element(option(name)).toHaveAttribute('data-highlighted', '');
}

export const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);
