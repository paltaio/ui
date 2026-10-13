import { page } from 'vitest/browser';

export const list = () => page.getByRole('list', { name: 'Steps' });
export const handle = (name: string) =>
	page.getByRole('button', { name: `Reorder ${name}`, exact: true });

export function focusHandle(name: string) {
	(handle(name).element() as HTMLElement).focus();
}
