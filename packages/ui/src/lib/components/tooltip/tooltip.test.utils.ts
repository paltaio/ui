import { page, userEvent } from 'vitest/browser';

export const tooltip = (text?: string) =>
	text ? page.getByRole('tooltip').filter({ hasText: text }) : page.getByRole('tooltip');
export const button = (name: string) => page.getByRole('button', { name, exact: true });

/** Moves focus into the harness from its first field, so Tab starts from a known place. */
export async function tab() {
	if (!document.activeElement || document.activeElement === document.body) {
		await page.getByRole('textbox', { name: 'Start' }).click();
	}
	await userEvent.tab();
}

export async function settled(element: Element) {
	await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
}
