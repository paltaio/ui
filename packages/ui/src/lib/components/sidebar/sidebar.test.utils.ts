import { page } from 'vitest/browser';

export const panel = () => page.getByTestId('panel');
export const trigger = () => page.getByRole('button', { name: 'Toggle sidebar' });

export const box = (element: Element) => element.getBoundingClientRect();
export const token = (name: string) =>
	parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
