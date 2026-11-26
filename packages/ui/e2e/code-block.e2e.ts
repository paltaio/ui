import { expect, test, type Page } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard, writeCount } from './clipboard.js';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { center, rect } from './geometry.js';
import { hitAt } from './pointer.js';

/** The block of "A chat answer" with a language whose code scrolls sideways. */
const withLanguage = (page: Page) =>
	example(page, 'A chat answer')
		.locator('[data-slot="code-block"]')
		.filter({ hasText: 'restic -r' });
const withoutLanguage = (page: Page) =>
	example(page, 'CodeBlock without a language, long line').locator('[data-slot="code-block"]');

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

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('with a language, a tap 1px below the header under the copy button goes to the code', async ({
		page
	}) => {
		const block = withLanguage(page);
		const copy = block.getByRole('button', { name: 'Copy' });
		const pre = block.locator('[data-slot="code-block-pre"]');
		await expect(pre).toHaveAttribute('tabindex', '0');
		await copy.scrollIntoViewIfNeeded();
		const header = await rect(block.locator('[data-slot="code-block-header"]'));
		const p = { x: center(await rect(copy)).x, y: header.y + header.height + 1 };

		expect(await hitAt(pre, p)).toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect(pre).toBeFocused();
		await expect(copy).not.toHaveAttribute('data-state');
		expect(await writeCount(page)).toBe(0);
	});

	test('without a language, the point 1px inside the end of the code beside the copy button is the code', async ({
		page
	}) => {
		const block = withoutLanguage(page);
		const copy = block.getByRole('button', { name: 'Copy' });
		const pre = block.locator('[data-slot="code-block-pre"]');
		await expect(pre).toHaveAttribute('tabindex', '0');
		await copy.scrollIntoViewIfNeeded();
		const code = await rect(pre);
		const p = { x: code.x + code.width - 1, y: center(await rect(copy)).y };

		expect(await hitAt(pre, p)).toBe(true);
	});

	test('the copy button takes a tap 7px above it and 7px before it, with a language and without', async ({
		page
	}) => {
		let taps = 0;
		for (const block of [withLanguage(page), withoutLanguage(page)]) {
			const copy = block.getByRole('button', { name: 'Copy' });
			await copy.scrollIntoViewIfNeeded();
			const b = await rect(copy);
			const c = center(b);
			for (const [side, p] of [
				['above', { x: c.x, y: b.y - 7 }],
				['before', { x: b.x - 7, y: c.y }]
			] as const) {
				expect(await hitAt(copy, p), side).toBe(true);
				await page.touchscreen.tap(p.x, p.y);
				await expect.poll(() => writeCount(page), side).toBe(++taps);
				const write = await settledWrite(page);
				await expect(copy).toHaveAttribute('data-state', write.ok ? 'copied' : 'failed');
			}
		}
	});
});
