import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve } from '../style.test.utils.js';
import TableHarness, { long } from './TableHarness.test.svelte';

const table = () => page.getByRole('table', { name: 'Hosts' });
const container = () => {
	const node = table().element().closest<HTMLElement>('.palta-table-container');
	if (!node) throw new Error('scroll container not rendered');
	return node;
};
const viewport = () => {
	const node = container().querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!node) throw new Error('viewport not rendered');
	return node;
};
const header = (name: string) => page.getByRole('columnheader', { name, exact: true });
const sortButton = (name: string) => header(name).getByRole('button');
const row = (name: string) => page.getByTestId(name);
const rect = (element: Element) => element.getBoundingClientRect();
const color = (value: string) => resolve(value, table().element());
const fill = (name: string) => getComputedStyle(row(name).element()).backgroundColor;
const transparent = 'rgba(0, 0, 0, 0)';

// Parks the mouse away from the table, so no row starts the next test hovered.
afterEach(async () => {
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

test('native table semantics: a table, column headers with scope, and data-slot on each part', async () => {
	await render(TableHarness);

	await expect.element(table()).toHaveAttribute('id', 'hosts');
	expect(page.getByRole('grid').query()).toBeNull();
	const heads = page.getByRole('columnheader').all();
	expect(heads).toHaveLength(6);
	for (const head of heads) expect(head.element().getAttribute('scope')).toBe('col');
	expect(page.getByRole('row').all()).toHaveLength(8);

	const node = table().element();
	for (const [selector, slot] of [
		['table', 'table'],
		['caption', 'table-caption'],
		['thead', 'table-header'],
		['tbody', 'table-body'],
		['tfoot', 'table-footer'],
		['tr', 'table-row'],
		['th', 'table-head'],
		['td', 'table-cell']
	]) {
		const part = selector === 'table' ? node : node.querySelector(selector);
		expect(part?.getAttribute('data-slot')).toBe(slot);
	}
});

test('aria-sort follows sort, and columns without sort have none', async () => {
	const { rerender } = await render(TableHarness, { sorts: { name: 'ascending', region: 'none' } });

	await expect.element(header('Name')).toHaveAttribute('aria-sort', 'ascending');
	await expect.element(header('Region')).toHaveAttribute('aria-sort', 'none');
	await expect.element(header('Size')).not.toHaveAttribute('aria-sort');
	await expect.element(header('Status')).not.toHaveAttribute('aria-sort');

	await rerender({ sorts: { name: 'none', size: 'descending' } });
	await expect.element(header('Name')).toHaveAttribute('aria-sort', 'none');
	await expect.element(header('Region')).not.toHaveAttribute('aria-sort');
	await expect.element(header('Size')).toHaveAttribute('aria-sort', 'descending');
});

test('with onSort a header is a button named by its column, and a press or Enter calls onSort', async () => {
	const onSort = vi.fn();
	const { rerender } = await render(TableHarness, {
		onSort,
		sorts: { name: 'ascending', region: 'none', size: 'none' }
	});

	for (const name of ['Name', 'Region', 'Size']) {
		await expect.element(sortButton(name)).toHaveAccessibleName(name);
		await expect.element(sortButton(name)).toHaveAttribute('type', 'button');
	}
	expect(sortButton('Status').query()).toBeNull();
	const icon = sortButton('Name').element().querySelector('[data-slot="icon"]');
	expect(icon?.getAttribute('aria-hidden')).toBe('true');

	await sortButton('Region').click();
	(sortButton('Size').element() as HTMLButtonElement).focus();
	await userEvent.keyboard('{Enter}');
	expect(onSort.mock.calls).toEqual([['region'], ['size']]);

	await rerender({ onSort: undefined });
	expect(page.getByRole('columnheader').getByRole('button').query()).toBeNull();
	await expect.element(header('Name')).toHaveAttribute('aria-sort', 'ascending');
});

test('the indicator of an unsorted column shows on hover and focus; a sorted one always shows', async () => {
	await render(TableHarness, { onSort: () => {}, sorts: { name: 'ascending', region: 'none' } });
	const opacity = (name: string) =>
		getComputedStyle(sortButton(name).element().querySelector('[data-slot="icon"]')!).opacity;

	expect(opacity('Name')).toBe('1');
	expect(opacity('Region')).toBe('0');
	await sortButton('Region').hover();
	await expect.poll(() => opacity('Region')).toBe('1');
	await page.getByRole('textbox', { name: 'Start' }).hover();
	await expect.poll(() => opacity('Region')).toBe('0');
	await page.getByRole('checkbox', { name: 'Select all hosts' }).click();
	await userEvent.tab();
	await userEvent.tab();
	await expect.element(sortButton('Region')).toHaveFocus();
	await expect.poll(() => opacity('Region')).toBe('1');
});

test('a sort button stays inside its header and keeps its label in line with the cells', async () => {
	await render(TableHarness, { onSort: () => {} });
	const button = sortButton('Name').element();
	const label = rect(button.querySelector('.palta-table-sort-label')!);
	const cell = rect(row('host-01').getByText('host-01', { exact: true }).element());

	expect(rect(button).left).toBeGreaterThanOrEqual(rect(header('Name').element()).left);
	expect(Math.abs(label.left - (cell.left + 12))).toBeLessThan(1);
});

test('a checkbox alone in a cell sits in the middle of the row, above the hairline, in a column that fits it', async () => {
	await render(TableHarness);

	for (const name of ['Select all hosts', 'Select host-01']) {
		const checkbox = page.getByRole('checkbox', { name }).element();
		const cell = checkbox.closest('th, td')!;
		const box = rect(checkbox);
		const middle = rect(cell).top + cell.clientHeight / 2;
		expect(Math.abs(box.top + box.height / 2 - middle)).toBeLessThan(0.5);
		expect(Math.abs(rect(cell).width - box.width - 24)).toBeLessThan(1);
	}
});

test('selected rows set aria-selected and take the selected fill; other rows fill on hover', async () => {
	await render(TableHarness, { selected: ['host-02'] });

	await expect.element(row('host-02')).toHaveAttribute('aria-selected', 'true');
	await expect.element(row('host-01')).toHaveAttribute('aria-selected', 'false');
	expect(page.getByRole('row').first().element().hasAttribute('aria-selected')).toBe(false);
	expect(fill('host-02')).toBe(color('var(--palta-color-state-selected)'));
	expect(fill('host-01')).toBe(transparent);

	await userEvent.hover(row('host-01'));
	await expect.poll(() => fill('host-01')).toBe(color('var(--palta-color-state-hover)'));
	await userEvent.hover(row('host-02'));
	await expect.poll(() => fill('host-02')).toBe(color('var(--palta-color-state-selected)'));
	expect(fill('host-01')).toBe(transparent);
});

test('row checkboxes and an indeterminate select-all drive selected', async () => {
	await render(TableHarness, { selected: ['host-02'] });
	const selectAll = page.getByRole('checkbox', { name: 'Select all hosts' });

	await expect.element(selectAll).toBePartiallyChecked();
	await page.getByRole('checkbox', { name: 'Select host-01' }).click();
	await expect.element(row('host-01')).toHaveAttribute('aria-selected', 'true');

	await selectAll.click();
	await expect.element(selectAll).toBeChecked();
	for (let index = 1; index <= 6; index++) {
		await expect.element(row(`host-0${index}`)).toHaveAttribute('aria-selected', 'true');
	}
	await selectAll.click();
	await expect.element(row('host-02')).toHaveAttribute('aria-selected', 'false');
	await expect.element(selectAll).not.toBePartiallyChecked();
});

test('a sticky header stays at the top of the container, opaque and underlined, while the rows scroll', async () => {
	const { rerender } = await render(TableHarness, { rows: 40, stickyHeader: true, bounded: true });
	const view = viewport();
	const head = header('Name').element();
	const top = rect(view).top;

	expect(container().classList.contains('bounded')).toBe(true);
	expect(view.scrollHeight).toBeGreaterThan(view.clientHeight);
	view.scrollTop = 400;
	await expect.poll(() => rect(row('host-04').element()).bottom).toBeLessThan(top);
	await expect.poll(() => Math.abs(rect(head).top - top)).toBeLessThan(1);
	const style = getComputedStyle(head);
	expect(style.backgroundColor).toBe(color('var(--palta-color-surface-canvas)'));
	expect(style.borderBottomWidth).toBe('1px');
	expect(style.borderBottomColor).toBe(color('var(--palta-color-border-default)'));
	// The top fade stays off so it does not cover the header; the bottom one stays on.
	await expect.poll(() => container().hasAttribute('data-overflow-y-start')).toBe(true);
	expect(container().hasAttribute('data-overflow-y-end')).toBe(true);
	const fade = (edge: string) =>
		getComputedStyle(view).getPropertyValue(`--palta-scroll-area-fade-${edge}`);
	const size = getComputedStyle(container()).getPropertyValue('--palta-scroll-area-fade');
	await expect.poll(() => fade('y-end')).toBe(size);
	expect(fade('y-start')).toBe('0px');

	await rerender({ stickyHeader: false });
	view.scrollTop = 400;
	await expect.poll(() => rect(head).bottom).toBeLessThan(top);
});

test('Empty spans every column of the header, and follows the header when columns change', async () => {
	const { rerender } = await render(TableHarness, { rows: 0 });
	const empty = page.getByTestId('empty');
	const cell = () => empty.element().querySelector('td')!;

	await expect.element(empty).toHaveAttribute('data-slot', 'table-empty');
	expect(cell().colSpan).toBe(6);
	expect(Math.abs(rect(cell()).width - rect(table().element()).width)).toBeLessThan(1);
	await expect.element(empty.getByText('No hosts match the filter.')).toBeVisible();
	await expect.element(empty.getByRole('button', { name: 'Clear filter' })).toBeVisible();
	await userEvent.hover(empty);
	expect(getComputedStyle(empty.element()).backgroundColor).toBe(transparent);

	await rerender({ regionColumn: false });
	await expect.poll(() => cell().colSpan).toBe(5);
});

test('align end sets the text at the end in tabular numerals that never wrap', async () => {
	await render(TableHarness, { onSort: () => {} });
	const size = row('host-01').element().querySelector('[data-align="end"]')!;
	const name = row('host-01').element().querySelector('[data-align="start"]')!;

	for (const node of [size, header('Size').element()]) {
		const style = getComputedStyle(node);
		expect(style.fontVariantNumeric).toBe('tabular-nums');
		expect(style.textAlign).toBe('end');
		expect(style.whiteSpace).toBe('nowrap');
	}
	expect(getComputedStyle(name).fontVariantNumeric).toBe('normal');
	expect(getComputedStyle(name).textAlign).toBe('start');
	// The indicator goes before the label, so the label ends where the numbers do.
	const button = sortButton('Size').element();
	const label = button.querySelector('.palta-table-sort-label')!;
	expect(rect(button.querySelector('[data-slot="icon"]')!).right).toBeLessThanOrEqual(
		rect(label).left
	);
	expect(Math.abs(rect(label).right - (rect(size).right - 12))).toBeLessThan(1);
});

test('comfortable rows are the density row height, and compact rows a step smaller', async () => {
	const { rerender } = await render(TableHarness);
	const heights = () =>
		page
			.getByRole('row')
			.all()
			.slice(0, 3)
			.map((item) => rect(item.element()).height);

	expect(heights()).toEqual([40, 40, 40]);
	await rerender({ appDensity: 'compact' });
	expect(heights()).toEqual([34, 34, 34]);
	await rerender({ appDensity: undefined, density: 'compact' });
	expect(heights()).toEqual([32, 32, 32]);
});

test('on a coarse pointer, compact rows keep the density row height', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(TableHarness, { density: 'compact' });

	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	expect(rect(row('host-01').element()).height).toBe(40);
});

test('a table wider than its container scrolls inside it, not the page, and fades the far edge', async () => {
	await render(TableHarness, { width: 'calc(var(--palta-space-12) * 5)' });
	const view = viewport();
	const frame = page.getByTestId('frame').element();

	expect(view.scrollWidth).toBeGreaterThan(view.clientWidth);
	expect(rect(container()).width).toBe(frame.clientWidth - 32);
	expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
	await expect.poll(() => container().hasAttribute('data-overflow-x-end')).toBe(true);
	expect(container().hasAttribute('data-overflow-x-start')).toBe(false);
	expect(getComputedStyle(view).maskImage).not.toBe('none');

	view.scrollLeft = view.scrollWidth;
	await expect.poll(() => container().hasAttribute('data-overflow-x-start')).toBe(true);
	expect(container().hasAttribute('data-overflow-x-end')).toBe(false);
});

test('long text ends in an ellipsis at the max width set on the cell', async () => {
	await render(TableHarness, { longName: true });
	const cell = row(long).getByText(long).element() as HTMLElement;
	const style = getComputedStyle(cell);

	expect(rect(cell).width).toBeLessThanOrEqual(144);
	expect(cell.scrollWidth).toBeGreaterThan(cell.clientWidth);
	expect(style.textOverflow).toBe('ellipsis');
	expect(style.whiteSpace).toBe('nowrap');
	expect(rect(row(long).element()).height).toBe(40);
});

test('an actions column fits its content at the end edge, and its head is named by a hidden label', async () => {
	await render(TableHarness);
	const head = header('Actions').element();
	const trigger = page.getByRole('button', { name: 'Actions for host-01' }).element();
	const cell = trigger.closest('td')!;

	expect(head.hasAttribute('data-actions')).toBe(true);
	expect(cell.hasAttribute('data-actions')).toBe(true);
	expect(rect(head.querySelector('.palta-table-actions-label')!).width).toBeLessThanOrEqual(1);
	expect(Math.abs(rect(cell).width - rect(trigger).width - 24)).toBeLessThan(1);
	for (const node of [head, cell]) expect(getComputedStyle(node).textAlign).toBe('end');
});

test('a menu button in a cell without actions always shows', async () => {
	await render(TableHarness, { actions: false });
	const trigger = page.getByRole('button', { name: 'Actions for host-01' });

	expect(header('Actions').element().hasAttribute('data-actions')).toBe(false);
	expect(getComputedStyle(trigger.element()).opacity).toBe('1');
});

test('the row menu button shows on row hover, on focus, and while its menu is open', async () => {
	await render(TableHarness);
	const trigger = page.getByRole('button', { name: 'Actions for host-01' });
	const opacity = () => getComputedStyle(trigger.element()).opacity;
	const away = () => page.getByRole('textbox', { name: 'Start' }).hover();

	expect(opacity()).toBe('0');
	await userEvent.hover(row('host-01'));
	expect(opacity()).toBe('1');
	await away();
	expect(opacity()).toBe('0');

	await trigger.click();
	await expect.element(page.getByRole('menu')).toBeVisible();
	await away();
	expect(opacity()).toBe('1');
	await userEvent.keyboard('{Escape}');
	await expect.element(trigger).toHaveFocus();
	expect(opacity()).toBe('1');
	(page.getByRole('textbox', { name: 'Start' }).element() as HTMLInputElement).focus();
	expect(opacity()).toBe('0');
});

test('a row checkbox clicked with the pointer leaves the menu button to the hover; keyboard focus shows it', async () => {
	await render(TableHarness);
	const trigger = page.getByRole('button', { name: 'Actions for host-01' });
	const checkbox = page.getByRole('checkbox', { name: 'Select host-01' });
	const opacity = () => getComputedStyle(trigger.element()).opacity;

	await checkbox.click();
	await page.getByRole('textbox', { name: 'Start' }).hover();
	expect(opacity()).toBe('0');

	(page.getByRole('checkbox', { name: 'Select all hosts' }).element() as HTMLInputElement).focus();
	await userEvent.tab();
	await expect.element(checkbox).toHaveFocus();
	expect(opacity()).toBe('1');
});

test('the row a menu is open from keeps the hover fill, and a selected row its selected fill', async () => {
	await render(TableHarness, { selected: ['host-02'] });
	const away = () => page.getByRole('textbox', { name: 'Start' }).hover();

	await page.getByRole('button', { name: 'Actions for host-01' }).click();
	await expect.element(page.getByRole('menu')).toBeVisible();
	await away();
	expect(fill('host-01')).toBe(color('var(--palta-color-state-hover)'));
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
	expect(fill('host-01')).toBe(transparent);

	await page.getByRole('button', { name: 'Actions for host-02' }).click();
	await expect.element(page.getByRole('menu')).toBeVisible();
	await away();
	expect(fill('host-02')).toBe(color('var(--palta-color-state-selected)'));
	await userEvent.keyboard('{Escape}');
});

test('a full example has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const props of [
			{ selected: ['host-02'], onSort: () => {}, sorts: { name: 'ascending' as const } },
			{ rows: 0 }
		]) {
			const { container, unmount } = await render(TableHarness, { theme, ...props });
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
