import { expect } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';

export const trigger = () => page.getByRole('button', { name: 'Filters' });
export const content = () => page.getByTestId('content');

export const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

/** Opens the popover from the keyboard. */
export async function open() {
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
}

export const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);
