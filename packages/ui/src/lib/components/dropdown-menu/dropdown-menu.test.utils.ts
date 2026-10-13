import { page, type Locator } from 'vitest/browser';

export const trigger = () => page.getByRole('button', { name: 'Actions' });
export const menu = (name = 'Actions') => page.getByRole('menu', { name });
export const content = () => page.getByTestId('content');
export const sub = () => page.getByTestId('sub');
export const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
export const checkbox = (name: string) => page.getByRole('menuitemcheckbox', { name });
export const chosen = () => page.getByTestId('chosen');

export const box = (locator: Locator) => locator.element().getBoundingClientRect();
export const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

export const scale = (element: Element) => {
	const value = getComputedStyle(element).scale;
	return value === 'none' ? 1 : parseFloat(value);
};
