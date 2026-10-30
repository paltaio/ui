import { page } from 'vitest/browser';

export const panel = () => page.getByTestId('panel');
export const trigger = () => page.getByRole('button', { name: 'Toggle sidebar' });

export const box = (element: Element) => element.getBoundingClientRect();
export const token = (name: string) =>
	parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));

/** The elements from `node` up to the panel, the panel left out. */
export function chain(node: Element) {
	const elements: Element[] = [];
	let el: Element | null = node;
	while (el && !el.matches('[data-slot="sidebar-panel"]')) {
		elements.push(el);
		el = el.parentElement;
	}
	return elements;
}

/** The product of the opacities from the element up to the panel. */
export const shown = (node: Element) =>
	chain(node).reduce((amount, el) => amount * Number(getComputedStyle(el).opacity), 1);
