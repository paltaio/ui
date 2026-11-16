import { expect } from 'vitest';
import { page } from 'vitest/browser';

/** The button of `day` in the page, or null while that day has none. */
export const dayButton = (day: string) =>
	document.querySelector<HTMLButtonElement>(`[data-slot="calendar-day"][data-day="${day}"]`);

/** The button of `date` as a locator, once it is rendered. */
export async function day(date: string) {
	await expect.poll(() => dayButton(date), { message: `${date} has a button` }).not.toBeNull();
	return page.elementLocator(dayButton(date)!);
}

/** The `data-day` of the focused element. */
export const focusedDay = () => document.activeElement?.getAttribute('data-day') ?? null;

/** The days whose cell has `aria-selected="true"`, in page order. */
export const selectedDays = () =>
	[...document.querySelectorAll('td[aria-selected="true"] [data-slot="calendar-day"]')].map(
		(button) => button.getAttribute('data-day')
	);
