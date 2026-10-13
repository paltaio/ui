import { page } from 'vitest/browser';

export const item = (name: string) => page.getByRole('treeitem', { name, exact: true });

export function part(name: string, slot: string) {
	const node = item(name).element().querySelector<HTMLElement>(`[data-slot="${slot}"]`);
	if (!node) throw new Error(`${name} renders no ${slot}`);
	return node;
}

export const row = (name: string) => part(name, 'tree-row');
export const chevron = (name: string) => part(name, 'tree-chevron');
export const collapse = (name: string) => part(name, 'tree-group').parentElement as HTMLElement;
export const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
