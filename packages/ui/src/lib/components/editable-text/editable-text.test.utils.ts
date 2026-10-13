import { page } from 'vitest/browser';

export const field = () => page.getByRole('textbox', { name: 'Name' });
export const button = (name: string) => page.getByRole('button', { name, exact: true });
export const trigger = () => page.getByTestId('trigger');

export const two = 'web-01\nweb-02';

export function part(slot: string) {
	const node = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
	if (!node) throw new Error(`no ${slot}`);
	return node;
}

export const root = () => part('editable-text');
export const height = (element: Element) => element.getBoundingClientRect().height;
export const lineHeight = (element: Element) =>
	Number.parseFloat(getComputedStyle(element).lineHeight);

export const preview = () => part('editable-text-preview');
export const view = () => page.elementLocator(preview());
