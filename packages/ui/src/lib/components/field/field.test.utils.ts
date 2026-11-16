import { page } from 'vitest/browser';

const field = () => page.getByTestId('field').element();

export function row() {
	const node = field().querySelector<HTMLElement>('[data-slot="field-error-row"]');
	if (!node) throw new Error('the Field has no error row');
	return node;
}

export const leaving = () =>
	field().querySelector<HTMLElement>('[data-slot="field-error-leaving"]');
