import { flushSync } from 'svelte';
import { expect, vi } from 'vitest';
import { page, type Locator } from 'vitest/browser';
import { start } from '../shared.test.utils.js';

/** The trigger of the card with only text in it. */
export const quota = () => page.getByRole('button', { name: 'quota', exact: true });
/** The trigger of the card with links and a Popover in it. */
export const config = () => page.getByRole('button', { name: 'config file', exact: true });
export const quotaCard = () => page.getByTestId('quota-card');
export const configCard = () => page.getByTestId('config-card');
export const button = (name: string) => page.getByRole('button', { name, exact: true });
export const link = (name: string) => page.getByRole('link', { name, exact: true });

/** Fakes the timers behind the delays, so a test steps through a delay instead of waiting. */
export const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

/** Runs the faked timers `ms` milliseconds ahead and renders what they changed. */
export function advance(ms: number) {
	vi.advanceTimersByTime(ms);
	flushSync();
}

/** The `data-state` of a trigger, read once the pending changes are rendered. */
export function state(trigger: Locator) {
	flushSync();
	return trigger.element().getAttribute('data-state');
}

/** Moves the mouse onto the first field, away from the triggers and the cards below them. */
export const away = () => start().hover({ force: true });

/** Fails unless the trigger's card is open. */
export async function expectOpen(trigger: Locator) {
	await expect.element(trigger).toHaveAttribute('data-state', 'open');
}

/** Fails unless the trigger's card is closed. */
export async function expectClosed(trigger: Locator) {
	await expect.element(trigger).toHaveAttribute('data-state', 'closed');
}
