import { expect, test, type Locator, type Page } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard, writeCount } from './clipboard.js';
import { open } from './gallery.js';

const values = (page: Page) => page.getByRole('region', { name: 'CopyButton next to values' });
const statusOf = (button: Locator) =>
	button.locator('xpath=following-sibling::*[@data-slot="copy-button-status"][1]');
const projectId = 'prj_7f3c9a12e4b8d605';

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
