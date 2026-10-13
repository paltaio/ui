import { expect } from 'vitest';
import { page } from 'vitest/browser';

export const trigger = () => page.getByRole('combobox', { name: 'Region' });
export const listbox = () => page.getByRole('listbox');
export const content = () => page.getByTestId('content');
export const option = (name: string) => page.getByRole('option', { name, exact: true });
export const value = () => page.getByTestId('value');

/** Whether the option is the highlighted one: the trigger's active descendant. */
export async function highlighted(name: string) {
	const node = option(name).element();
	await expect.element(trigger()).toHaveAttribute('aria-activedescendant', node.id);
	await expect.element(option(name)).toHaveAttribute('data-highlighted', '');
}
