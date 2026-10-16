import { expect, test } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard } from './clipboard.js';
import { overflows } from './dom.js';
import { open, pageFits } from './gallery.js';

test.beforeEach(async ({ page, context, browserName }) => {
	await allowClipboard(context, browserName);
	await spyOnClipboard(page);
	await open(page, '/prose');
});

test('Copy copies the code', async ({ page }) => {
	const block = page.locator('[data-slot="code-block"]').filter({ hasText: 'restic -r' });
	const code = (await block.locator('[data-slot="code-block-code"]').textContent()) ?? '';
	expect(code).toContain('pg_ctl');

	await block.getByRole('button', { name: 'Copy' }).click();
	expect((await settledWrite(page)).text).toBe(code);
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
