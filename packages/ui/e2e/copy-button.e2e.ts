import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { allowClipboard, settledWrite, spyOnClipboard, writeCount } from './clipboard.js';
import { example, open } from './gallery.js';
import { boxes, boxesIn, rect, within } from './geometry.js';

const values = (page: Page) => page.getByRole('region', { name: 'CopyButton next to values' });
const statusOf = (button: Locator) =>
	button.locator('xpath=following-sibling::*[@data-slot="copy-button-status"][1]');
const projectId = 'prj_7f3c9a12e4b8d605';
const labeled = (page: Page) => example(page, 'CopyButton with a visible label');

test.beforeEach(async ({ context, browserName }) => {
	await allowClipboard(context, browserName);
});

test('a click copies the value and shows the result for 1.5 seconds', async ({ page }) => {
	await spyOnClipboard(page);
	await page.clock.install();
	await open(page, '/prose');
	// Paused, the page's timers and animation frames run only in runFor.
	await page.clock.pauseAt(Date.now() + 60_000);
	const button = values(page).getByRole('button', { name: 'Copy project ID' });
	const status = statusOf(button);
	await expect(status).toHaveText('');
	await expect(button).not.toHaveAttribute('data-state');

	await button.click();
	const write = await settledWrite(page);
	expect(write.text).toBe(projectId);
	const [state, announcement, report] = write.ok
		? ['copied', 'Copied', 'Copied the project ID.']
		: ['failed', 'Copy failed', 'The browser blocked the clipboard.'];
	await expect(button).toHaveAttribute('data-state', state);
	await expect(values(page).getByText(report)).toBeVisible();
	await expect(button).toHaveAccessibleName('Copy project ID');
	await page.clock.runFor(20);
	await expect(status).toHaveText(announcement);

	await page.clock.runFor(1_280);
	await expect(button).toHaveAttribute('data-state', state);
	await expect(status).toHaveText(announcement);
	await page.clock.runFor(400);
	await expect(button).not.toHaveAttribute('data-state');
	await expect(status).toHaveText('');
	await expect(button).toHaveAccessibleName('Copy project ID');
});

test('the live region is polite and takes no space beside the button', async ({ page }) => {
	await spyOnClipboard(page);
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy project ID' });
	const status = statusOf(button);
	const politeness = await status.evaluate(
		(el) => el.getAttribute('aria-live') ?? (el.getAttribute('role') === 'status' ? 'polite' : '')
	);
	expect(politeness).toBe('polite');
	const position = await status.evaluate((el) => getComputedStyle(el).position);
	expect(['absolute', 'fixed']).toContain(position);

	const row = button.locator('xpath=..');
	const before = await row.evaluate((el) => el.getBoundingClientRect().width);
	await button.click();
	await settledWrite(page);
	await expect(button).toHaveAttribute('data-state', /^(copied|failed)$/);
	expect(await row.evaluate((el) => el.getBoundingClientRect().width)).toBe(before);
});

test('Enter and Space copy from the keyboard', async ({ page }) => {
	await spyOnClipboard(page);
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy project ID' });
	await button.focus();
	await page.keyboard.press('Enter');
	await settledWrite(page);
	await page.keyboard.press('Space');
	await expect.poll(() => writeCount(page)).toBe(2);
});

test('a tap copies', { tag: '@touch' }, async ({ page }) => {
	await spyOnClipboard(page);
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy project ID' });
	await button.scrollIntoViewIfNeeded();
	await button.tap();
	const write = await settledWrite(page);
	expect(write.text).toBe(projectId);
	await expect(button).toHaveAttribute('data-state', write.ok ? 'copied' : 'failed');
});

test('a result moves nothing in the labeled example', async ({ page }) => {
	await spyOnClipboard(page);
	// The clock stops, so a result stays on the button until the test ends.
	await page.clock.install({ time: new Date('2026-06-01T11:59:00Z') });
	await page.clock.pauseAt(new Date('2026-06-01T12:00:00Z'));
	await open(page, '/prose');
	const region = labeled(page);
	const buttons = region.getByRole('button');
	await expect(buttons).toHaveCount(4);
	const parts = region.locator('button, code');
	const rest = await boxesIn(parts, region);

	for (const button of await buttons.all()) {
		await button.click();
		await expect(button).toHaveAttribute('data-state', /^(copied|failed)$/);
		await waitForAnimations(button);
		expect(await boxesIn(parts, region)).toEqual(rest);
	}
});

test(
	'a tap on each labeled button copies the value beside it',
	{ tag: '@touch' },
	async ({ page }) => {
		await spyOnClipboard(page);
		await open(page, '/prose');
		const buttons = labeled(page).getByRole('button');
		await expect(buttons).toHaveCount(4);

		for (const [index, button] of (await buttons.all()).entries()) {
			const shown = button.locator('xpath=ancestor::*[.//code][1]//code');
			await expect(shown).toHaveCount(1);
			const value = (await shown.textContent())?.trim();
			await button.scrollIntoViewIfNeeded();
			await button.tap();
			await expect.poll(() => writeCount(page)).toBe(index + 1);
			const write = await settledWrite(page);
			expect(write.text).toBe(value);
		}
	}
);

test.describe('narrow screen', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('every value and button of the labeled example stays inside its column', async ({
		page
	}) => {
		await open(page, '/prose');
		const region = labeled(page);
		await expect(region.getByRole('button')).toHaveCount(4);
		const column = await rect(region.locator('.column'));
		for (const part of await boxes(region.locator('button, code')))
			expect(within(part, column)).toBe(true);
	});
});
