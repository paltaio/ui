import { expect, test, type Locator, type Page } from '@playwright/test';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { tokenColor } from './tokens.js';

const hostsExample = (page: Page) => example(page, 'Sorting, selection, and row menus');
const hosts = (page: Page) => hostsExample(page).getByRole('table', { name: 'Hosts' });

/** Whether the element paints: not hidden, and neither it nor an ancestor at opacity 0. */
const paints = (target: Locator) =>
	target.evaluate((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));

const viewportOf = (table: Locator) =>
	table.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');

async function rest(page: Page) {
	await page.mouse.move(2, 2);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/table');
});

test.describe('row actions', () => {
	test('show while the pointer is over the row', async ({ page }) => {
		const table = hosts(page);
		const web01 = table.getByRole('button', { name: 'Actions for web-01' });
		const web02 = table.getByRole('button', { name: 'Actions for web-02' });
		await rest(page);
		await expect.poll(() => paints(web01)).toBe(false);

		await table.getByRole('cell', { name: 'web-01', exact: true }).hover();
		await expect.poll(() => paints(web01)).toBe(true);
		await expect.poll(() => paints(web02)).toBe(false);

		await rest(page);
		await expect.poll(() => paints(web01)).toBe(false);
	});

	test('show while a control in the row or the cell has keyboard focus', async ({ page }) => {
		const table = hosts(page);
		await rest(page);
		await table.getByRole('button', { name: 'Size' }).focus();
		await page.keyboard.press('Tab');
		const name = await page.evaluate(
			() => document.activeElement?.getAttribute('aria-label')?.replace('Select ', '') ?? ''
		);
		expect(name).not.toBe('');
		const actions = table.getByRole('button', { name: `Actions for ${name}` });
		await expect.poll(() => paints(actions)).toBe(true);

		await page.keyboard.press('Tab');
		await expect(actions).toBeFocused();
		await expect.poll(() => paints(actions)).toBe(true);

		await page.keyboard.press('Tab');
		await expect.poll(() => paints(actions)).toBe(false);
	});
});

test.describe('layout', () => {
	test('the sticky header stays at the top while the rows scroll under it', async ({ page }) => {
		const table = example(page, 'Sticky header').getByRole('table', { name: 'Fleet' });
		const viewport = viewportOf(table);
		await expect(viewport).toHaveAttribute('tabindex', '0');

		await viewport.focus();
		await page.keyboard.press('PageDown');
		await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);

		const layout = await table.evaluate((el) => {
			const viewport = el.closest('[data-slot="scroll-area-viewport"]');
			const head = el.querySelector('thead th');
			if (!viewport || !head) throw new Error('missing parts');
			const v = viewport.getBoundingClientRect();
			const h = head.getBoundingClientRect();
			const hit = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2);
			return {
				offset: h.top - v.top,
				onTop: hit !== null && head.contains(hit),
				fill: getComputedStyle(head).backgroundColor
			};
		});
		expect(Math.abs(layout.offset)).toBeLessThanOrEqual(1);
		expect(layout.onTop).toBe(true);
		expect(layout.fill).toBe(await tokenColor(page, '--palta-color-surface-base'));
	});

	test('a table wider than its container scrolls inside it and never widens the page', async ({
		page
	}) => {
		const table = example(page, 'Narrow container').getByRole('table', {
			name: 'Hosts in a narrow panel'
		});
		const viewport = viewportOf(table);
		expect(await overflows(viewport)).toBe(true);
		await expect(viewport).toHaveAttribute('tabindex', '0');
		await viewport.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('touch', () => {
	test('row actions always show on a touch screen', { tag: '@touch' }, async ({ page }) => {
		const actions = hosts(page).getByRole('button', { name: 'Actions for web-01' });
		await actions.scrollIntoViewIfNeeded();
		await expect.poll(() => paints(actions)).toBe(true);
	});
});
