import { page } from 'vitest/browser';

export const trigger = () => page.getByRole('button', { name: 'Retention' });
export const content = () => page.getByTestId('content');

export const height = (element: Element) => parseFloat(getComputedStyle(element).height);
