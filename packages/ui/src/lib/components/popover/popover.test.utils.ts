import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { focus } from '../shared.test.utils.js';

export const trigger = () => page.getByRole('button', { name: 'Filters' });
export const content = () => page.getByTestId('content');

/** Opens the popover from the keyboard. */
export async function open() {
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
}
