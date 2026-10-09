import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

const frame = () => new Promise(requestAnimationFrame);
const sheet = () => page.getByRole('dialog', { name: 'Details' });
const toggle = () => page.getByRole('button', { name: 'Toggle details' });

/**
 * Waits for the sheet to finish sliding in. While it slides, a click aimed at a tab can land where
 * the tab was, past the edge of the page.
 */
async function slidIn() {
	const animations = (sheet().element() as HTMLElement).getAnimations();
	await Promise.all(animations.map((animation) => animation.finished));
}

/** Renders the page at a phone's size, where the details are a sheet. */
async function phone() {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(390, 844);
	await render(Page, { data: { hostsSize: undefined }, params: {}, form: undefined });
}

test('the saved size of the persisted example is there from the first render, and stays', async () => {
	await render(Page, { data: { hostsSize: 31 }, params: {}, form: undefined });
	const handle = page.getByRole('separator', { name: 'Resize host details' }).element();
	const panel = document.getElementById(handle.getAttribute('aria-controls') ?? '');
	const group = handle.parentElement;
	if (!panel || !group) throw new Error('the persisted example has no panel');
	const share = () => (panel.getBoundingClientRect().width / group.clientWidth) * 100;

	expect(handle.getAttribute('aria-valuenow')).toBe('31');
	const first = share();
	expect(first).toBeCloseTo(31, 0);
	await frame();
	await frame();
	expect(share()).toBe(first);
});

test('the details sheet opens with focus on the selected tab, from a click and from the keyboard', async () => {
	await phone();

	await toggle().click();
	await expect.element(sheet()).toBeVisible();
	await expect.element(sheet().getByRole('tab', { name: 'Files' })).toHaveFocus();
	await slidIn();
	await sheet().getByRole('tab', { name: 'Terminal' }).click();
	await expect
		.element(sheet().getByRole('tab', { name: 'Terminal' }))
		.toHaveAttribute('aria-selected', 'true');
	await userEvent.keyboard('{Escape}');
	await expect.element(sheet()).not.toBeInTheDocument();

	(toggle().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(sheet()).toBeVisible();
	await expect.element(sheet().getByRole('tab', { name: 'Terminal' })).toHaveFocus();
});

test('on a touch screen the sheet opens with focus on the selected tab', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await phone();

	await toggle().click();
	await expect.element(sheet()).toBeVisible();
	await expect.element(sheet().getByRole('tab', { name: 'Files' })).toHaveFocus();
});
