import { expect, test, type Page } from '@playwright/test';
import { allowClipboard, lastWrite, spyOnClipboard } from './clipboard.js';
import { overflows } from './dom.js';
import { open, pageFits } from './gallery.js';

const blockWith = (page: Page, text: string) =>
	page.locator('[data-slot="code-block"]').filter({ hasText: text });

test.beforeEach(async ({ page, context, browserName }) => {
	await allowClipboard(context, browserName);
	await spyOnClipboard(page);
	await open(page, '/prose');
});

test('the header shows the language, and Copy copies the code', async ({ page }) => {
	const block = blockWith(page, 'restic -r');
	await expect(block.locator('[data-slot="code-block-language"]')).toHaveText('sh');
	const code = (await block.locator('[data-slot="code-block-code"]').textContent()) ?? '';
	expect(code).toContain('pg_ctl');

	const button = block.getByRole('button', { name: 'Copy' });
	await button.click();
	await expect.poll(async () => (await lastWrite(page))?.ok ?? null).not.toBeNull();
	const write = await lastWrite(page);
	expect(write?.text).toBe(code);

	const status = button.locator('xpath=following-sibling::*[@data-slot="copy-button-status"][1]');
	if (write?.ok) {
		await expect(button).toHaveAttribute('data-state', 'copied');
		await expect(status).toHaveText('Copied');
	} else {
		await expect(button).toHaveAttribute('data-state', 'failed');
		await expect(status).toHaveText('Copy failed');
	}
	await expect(button).toHaveAccessibleName('Copy');
});

test('code with long lines scrolls in a named region that the keyboard reaches', async ({
	page
}) => {
	const region = page.getByRole('region', { name: 'sh code' });
	await expect(region).toHaveAttribute('tabindex', '0');
	expect(await overflows(region)).toBe(true);
	await region.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	expect(await pageFits(page)).toBe(true);
});

test('wrap breaks long lines at the edge, and code that fits stays out of the tab order', async ({
	page
}) => {
	const log = blockWith(page, 'backup started');
	await expect(log).toHaveAttribute('data-wrap');
	const pre = log.locator('[data-slot="code-block-pre"]');
	expect(await overflows(pre)).toBe(false);
	await expect(pre).not.toHaveAttribute('tabindex', '0');
	await expect(page.getByRole('region', { name: 'log code' })).toHaveCount(0);

	const short = blockWith(page, 'systemctl restart backup.timer').locator(
		'[data-slot="code-block-pre"]'
	);
	await expect(short).not.toHaveAttribute('tabindex', '0');
	await expect(short).not.toHaveAttribute('role', 'region');
});

test('without a language the copy button sits beside the first line, not over the code', async ({
	page
}) => {
	const block = blockWith(page, 'systemctl restart backup.timer');
	const button = block.getByRole('button', { name: 'Copy' });
	await expect(button).toBeVisible();
	await expect(block.locator('[data-slot="code-block-language"]')).toHaveCount(0);
	const layout = await block.evaluate((root) => {
		const code = root.querySelector('[data-slot="code-block-code"]');
		const button = root.querySelector('button');
		if (!code || !button) throw new Error('missing parts');
		const range = document.createRange();
		range.selectNodeContents(code);
		const text = range.getBoundingClientRect();
		const b = button.getBoundingClientRect();
		const overlaps =
			b.left < text.right && b.right > text.left && b.top < text.bottom && b.bottom > text.top;
		return { overlaps, sameLine: b.top < text.bottom && b.bottom > text.top };
	});
	expect(layout.overlaps).toBe(false);
	expect(layout.sameLine).toBe(true);
});

test('copy={false} drops the button and the header', async ({ page }) => {
	const block = blockWith(page, 'journalctl -u backup.service');
	await expect(block.getByRole('button')).toHaveCount(0);
	await expect(block.locator('[data-slot="code-block-header"]')).toHaveCount(0);
});

test.describe('narrow screen', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('code blocks never widen the page', async ({ page }) => {
		const blocks = page.locator('[data-slot="code-block"]');
		expect(await blocks.count()).toBeGreaterThan(0);
		for (const block of await blocks.all()) {
			const fits = await block.evaluate((el) => {
				const r = el.getBoundingClientRect();
				const parent = el.parentElement?.getBoundingClientRect();
				return parent ? r.right <= parent.right + 0.5 && el.scrollWidth <= el.clientWidth : false;
			});
			expect(fits).toBe(true);
		}
		expect(await pageFits(page)).toBe(true);
	});
});
