import { expect, test, type Locator, type Page } from '@playwright/test';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { pixels, tokenColor } from './tokens.js';

const hostsExample = (page: Page) => example(page, 'Sorting, selection, and row menus');
const hosts = (page: Page) => hostsExample(page).getByRole('table', { name: 'Hosts' });

/** The text of each body cell in the column with the header `name`. */
const column = (table: Locator, name: string) =>
	table.evaluate((el, name) => {
		const heads = [...el.querySelectorAll('thead th')];
		const index = heads.findIndex((th) => th.textContent?.trim() === name);
		if (index < 0) throw new Error(`no column ${name}`);
		return [...el.querySelectorAll('tbody tr')].map(
			(tr) => tr.children[index]?.textContent?.trim() ?? ''
		);
	}, name);

const isSorted = <T>(values: T[], compare: (a: T, b: T) => number) =>
	values.every((value, i) => i === 0 || compare(values[i - 1], value) <= 0);

const text = (a: string, b: string) => a.localeCompare(b);
const number = (a: number, b: number) => a - b;
const reverse =
	<T>(compare: (a: T, b: T) => number) =>
	(a: T, b: T) =>
		compare(b, a);

const gigabytes = (value: string) => Number(value.replace(/[^\d.]/g, ''));
const hours = (value: string) => {
	if (value === '-') return 0;
	const days = /(\d+)d/.exec(value)?.[1] ?? '0';
	const rest = /(\d+)h/.exec(value)?.[1] ?? '0';
	return Number(days) * 24 + Number(rest);
};

/** Whether the element paints: not hidden, and neither it nor an ancestor at opacity 0. */
const paints = (target: Locator) =>
	target.evaluate((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));

/** The fill of a row, from the row or, where the row paints none, from its first cell. */
const fill = (row: Locator) =>
	row.evaluate((el) => {
		const transparent = (color: string) => color === 'transparent' || /, 0\)$|\/ 0\)$/.test(color);
		const own = getComputedStyle(el).backgroundColor;
		return transparent(own) && el.firstElementChild
			? getComputedStyle(el.firstElementChild).backgroundColor
			: own;
	});

const viewportOf = (table: Locator) =>
	table.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');

async function rest(page: Page) {
	await page.mouse.move(2, 2);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/table');
});

test.describe('sorting', () => {
	test('the sorted column sets aria-sort, and columns that do not sort have none', async ({
		page
	}) => {
		const table = hosts(page);
		await expect(table.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
			'aria-sort',
			'ascending'
		);
		for (const name of ['Region', 'Uptime', 'Size']) {
			await expect(table.getByRole('columnheader', { name })).toHaveAttribute('aria-sort', 'none');
		}
		for (const name of ['Status', 'Created']) {
			await expect(table.getByRole('columnheader', { name })).not.toHaveAttribute('aria-sort');
		}
		expect(isSorted(await column(table, 'Name'), text)).toBe(true);
	});

	test('a click on a header sorts by it, and a second click reverses the order', async ({
		page
	}) => {
		const table = hosts(page);
		const region = table.getByRole('button', { name: 'Region' });
		await region.click();
		await expect(table.getByRole('columnheader', { name: 'Region' })).toHaveAttribute(
			'aria-sort',
			'ascending'
		);
		await expect(table.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
			'aria-sort',
			'none'
		);
		expect(isSorted(await column(table, 'Region'), text)).toBe(true);

		await region.click();
		await expect(table.getByRole('columnheader', { name: 'Region' })).toHaveAttribute(
			'aria-sort',
			'descending'
		);
		expect(isSorted(await column(table, 'Region'), reverse(text))).toBe(true);

		await table.getByRole('button', { name: 'Uptime' }).click();
		expect(isSorted((await column(table, 'Uptime')).map(hours), number)).toBe(true);
	});

	test('Enter and Space press a sort button, and Tab moves through them', async ({ page }) => {
		const table = hosts(page);
		const size = table.getByRole('button', { name: 'Size' });
		const header = table.getByRole('columnheader', { name: 'Size' });

		await table.getByRole('button', { name: 'Name' }).focus();
		for (const name of ['Region', 'Uptime', 'Size']) {
			await page.keyboard.press('Tab');
			await expect(table.getByRole('button', { name })).toBeFocused();
		}

		await page.keyboard.press('Enter');
		await expect(header).toHaveAttribute('aria-sort', 'ascending');
		expect(isSorted((await column(table, 'Size')).map(gigabytes), number)).toBe(true);
		await page.keyboard.press('Space');
		await expect(header).toHaveAttribute('aria-sort', 'descending');
		expect(isSorted((await column(table, 'Size')).map(gigabytes), reverse(number))).toBe(true);
		await expect(size).toBeFocused();
	});
});

test.describe('selection', () => {
	test('a row checkbox selects its row, and select-all reads as mixed', async ({ page }) => {
		const region = hostsExample(page);
		const table = hosts(page);
		const total = (await column(table, 'Name')).length;
		await expect(region.getByText(`${total} hosts`, { exact: true })).toBeVisible();

		const box = table.getByRole('checkbox', { name: 'Select web-01' });
		const row = table
			.getByRole('row')
			.filter({ has: page.getByRole('checkbox', { name: 'Select web-01' }) });
		await expect(row).toHaveAttribute('aria-selected', 'false');
		await box.click();
		await expect(row).toHaveAttribute('aria-selected', 'true');
		await expect(region.getByText('1 selected', { exact: true })).toBeVisible();

		const all = table.getByRole('checkbox', { name: 'Select all hosts' });
		await expect(all).toBeChecked({ indeterminate: true });

		await all.click();
		await expect(all).toBeChecked();
		await expect(table.locator('tbody tr[aria-selected="true"]')).toHaveCount(total);
		await expect(region.getByText(`${total} selected`, { exact: true })).toBeVisible();

		await all.click();
		await expect(all).not.toBeChecked();
		await expect(table.locator('tbody tr[aria-selected="true"]')).toHaveCount(0);
		await expect(region.getByText(`${total} hosts`, { exact: true })).toBeVisible();
	});

	test('Space toggles a row checkbox', async ({ page }) => {
		const table = hosts(page);
		const box = table.getByRole('checkbox', { name: 'Select web-02' });
		await box.focus();
		await page.keyboard.press('Space');
		const row = table
			.getByRole('row')
			.filter({ has: page.getByRole('checkbox', { name: 'Select web-02' }) });
		await expect(row).toHaveAttribute('aria-selected', 'true');
	});

	test('the table does not move when the bulk actions appear', async ({ page }) => {
		const table = hosts(page);
		const top = () => table.evaluate((el) => el.getBoundingClientRect().top);
		const before = await top();
		await table.getByRole('checkbox', { name: 'Select web-01' }).click();
		await expect(hostsExample(page).getByRole('button', { name: 'Clear selection' })).toBeVisible();
		expect(await top()).toBe(before);
	});

	test('a selected row keeps the selected fill under the pointer', async ({ page }) => {
		const table = hosts(page);
		const box = table.getByRole('checkbox', { name: 'Select web-01' });
		const row = table
			.getByRole('row')
			.filter({ has: page.getByRole('checkbox', { name: 'Select web-01' }) });
		await box.click();
		const selected = await tokenColor(page, '--palta-color-state-selected');
		await expect.poll(() => fill(row)).toBe(selected);
		await rest(page);
		await expect.poll(() => fill(row)).toBe(selected);
	});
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

	test('show while their menu is open, and the row keeps the hover fill', async ({ page }) => {
		const table = hosts(page);
		const cell = table.getByRole('cell', { name: 'web-01', exact: true });
		const row = table
			.getByRole('row')
			.filter({ has: page.getByRole('cell', { name: 'web-01', exact: true }) });
		const actions = table.getByRole('button', { name: 'Actions for web-01' });
		const hover = await tokenColor(page, '--palta-color-state-hover');

		await cell.hover();
		await expect.poll(() => fill(row)).toBe(hover);
		await actions.click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		await rest(page);
		await expect(menu).toBeVisible();
		await expect.poll(() => paints(actions)).toBe(true);
		await expect.poll(() => fill(row)).toBe(hover);

		await menu.getByRole('menuitem', { name: 'Restart' }).click();
		await expect(hostsExample(page).getByRole('status')).toHaveText('Restarting web-01.');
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
		expect(layout.fill).toBe(await tokenColor(page, '--palta-color-surface-card'));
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

	test('rows are --palta-row-h tall, and compact rows --palta-control-md', async ({ page }) => {
		const comfortable = await pixels(page, '--palta-row-h');
		const compact = await pixels(page, '--palta-control-md');
		const heightOf = (row: Locator) => row.evaluate((el) => el.getBoundingClientRect().height);

		const hostRow = hosts(page).locator('tbody tr').first();
		expect(await heightOf(hostRow)).toBeCloseTo(comfortable, 0);
		const backupRow = example(page, 'Compact')
			.getByRole('table', { name: "Last night's backups" })
			.locator('tbody tr')
			.first();
		expect(await heightOf(backupRow)).toBeCloseTo(compact, 0);
	});

	test('the empty row spans every column and offers to clear the filter', async ({ page }) => {
		const region = example(page, 'Empty');
		const table = region.getByRole('table', { name: 'Hosts matching the filter' });
		const message = table.getByRole('cell', { name: /No hosts match "gpu"\./ });
		await expect(message).toHaveAttribute('colspan', '4');

		await message.getByRole('button', { name: 'Clear filter' }).click();
		await expect(table.locator('tbody tr')).not.toHaveCount(1);
		await expect(table.getByText('No hosts match')).toHaveCount(0);

		await region.getByRole('searchbox', { name: 'Filter hosts' }).fill('zz');
		await expect(table.getByRole('cell', { name: /No hosts match "zz"\./ })).toBeVisible();
	});
});

test.describe('touch', () => {
	test('row actions always show on a touch screen', { tag: '@touch' }, async ({ page }) => {
		const actions = hosts(page).getByRole('button', { name: 'Actions for web-01' });
		await actions.scrollIntoViewIfNeeded();
		await expect.poll(() => paints(actions)).toBe(true);
	});

	test(
		'compact rows are as tall as comfortable rows on a coarse pointer',
		{ tag: '@touch' },
		async ({ page }) => {
			const comfortable = hosts(page).locator('tbody tr').first();
			const compact = example(page, 'Compact')
				.getByRole('table', { name: "Last night's backups" })
				.locator('tbody tr')
				.first();
			const heightOf = (row: Locator) => row.evaluate((el) => el.getBoundingClientRect().height);
			expect(await heightOf(compact)).toBeCloseTo(await heightOf(comfortable), 0);
		}
	);
});
