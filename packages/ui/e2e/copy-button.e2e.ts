import { expect, test, type Locator, type Page } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard, writeCount } from './clipboard.js';
import { open } from './gallery.js';

const values = (page: Page) => page.getByRole('region', { name: 'CopyButton next to values' });
const statusOf = (button: Locator) =>
	button.locator('xpath=following-sibling::*[@data-slot="copy-button-status"][1]');
const projectId = 'prj_7f3c9a12e4b8d605';
const apiKey = 'key_V2xq8NcR4mT0bZ7aLp3sHd9Kf6Ye1Wu5';

test.beforeEach(async ({ context, browserName }) => {
	await allowClipboard(context, browserName);
});

test('a click copies the value and shows the result for 1.5 seconds', async ({ page }) => {
	await spyOnClipboard(page);
	await page.clock.install();
	await open(page, '/prose');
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
	await expect(status).toHaveText(announcement);
	await expect(values(page).getByText(report)).toBeVisible();
	await expect(button).toHaveAccessibleName('Copy project ID');

	await page.clock.runFor(1_300);
	await expect(button).toHaveAttribute('data-state', state);
	await page.clock.runFor(400);
	await expect(button).not.toHaveAttribute('data-state');
	await expect(status).toHaveText('');
	await expect(button).toHaveAccessibleName('Copy project ID');
});

test('another click restarts the 1.5 seconds', async ({ page }) => {
	await spyOnClipboard(page);
	await page.clock.install();
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy project ID' });

	await button.click();
	await settledWrite(page);
	await expect(button).toHaveAttribute('data-state', /^(copied|failed)$/);
	await page.clock.runFor(1_000);
	await button.click();
	await expect.poll(() => writeCount(page)).toBe(2);
	await settledWrite(page);
	await page.clock.runFor(1_000);
	await expect(button).toHaveAttribute('data-state', /^(copied|failed)$/);
	await page.clock.runFor(700);
	await expect(button).not.toHaveAttribute('data-state');
});

test('a function value is called at click time, so the masked key copies in full', async ({
	page
}) => {
	await spyOnClipboard(page);
	await open(page, '/prose');
	const row = values(page);
	await expect(row.getByText(apiKey)).toHaveCount(0);
	await row.getByRole('button', { name: 'Copy API key' }).click();
	const write = await settledWrite(page);
	expect(write.text).toBe(apiKey);
});

test('without the clipboard API the copy fails and says so', async ({ page }) => {
	await spyOnClipboard(page, 'missing');
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy project ID' });
	await button.click();
	await expect(button).toHaveAttribute('data-state', 'failed');
	await expect(statusOf(button)).toHaveText('Copy failed');
	await expect(values(page).getByText('The browser blocked the clipboard.')).toBeVisible();
	await expect(button).toHaveAccessibleName('Copy project ID');
});

test('a write the browser rejects fails and says so', async ({ page }) => {
	await spyOnClipboard(page, 'reject');
	await open(page, '/prose');
	const button = values(page).getByRole('button', { name: 'Copy API key' });
	await button.click();
	const write = await settledWrite(page);
	expect(write.ok).toBe(false);
	await expect(button).toHaveAttribute('data-state', 'failed');
	await expect(statusOf(button)).toHaveText('Copy failed');
	await expect(values(page).getByText('The browser blocked the clipboard.')).toBeVisible();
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
