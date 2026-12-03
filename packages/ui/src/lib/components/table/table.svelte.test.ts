import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import {
	frame,
	frames,
	hitsAround,
	hoverStart,
	openContextMenu,
	targetEdge
} from '../shared.test.utils.js';
import {
	adjust,
	computed,
	control,
	disabledFieldText,
	fieldBox,
	finish,
	forcedColors,
	ink,
	line,
	lines,
	near,
	outline,
	rect,
	resolve,
	ringColor
} from '../style.test.utils.js';
import TableContextHarness from './TableContextHarness.test.svelte';
import TableHarness, { long } from './TableHarness.test.svelte';
import TableLinksHarness from './TableLinksHarness.test.svelte';
import TableSelectedHarness from './TableSelectedHarness.test.svelte';
import TableSurface from './TableSurface.test.svelte';
import { bodyRowHeight, containerOf, layers, transparent, viewportOf } from './table.test.utils.js';

const table = () => page.getByRole('table', { name: 'Hosts' });
const container = () => containerOf(table().element());
const viewport = () => viewportOf(table().element());
const header = (name: string) => page.getByRole('columnheader', { name, exact: true });
const sortButton = (name: string) => header(name).getByRole('button');
const row = (name: string) => page.getByTestId(name);
const color = (value: string) => resolve(value, table().element());
const px = (value: string) => Number.parseFloat(computed('block-size', value, table().element()));
const firstCell = (name: string) => (row(name).element() as HTMLTableRowElement).cells[0];
const fill = (name: string) => getComputedStyle(firstCell(name)).backgroundColor;
const padding = (style: CSSStyleDeclaration) => [
	style.paddingTop,
	style.paddingRight,
	style.paddingBottom,
	style.paddingLeft
];

// Parks the mouse away from the table, so no row starts the next test hovered.
afterEach(hoverStart);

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

test('a checkbox alone in a cell sits in the middle of the row, in a column that fits it', async () => {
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

test('selected rows set aria-selected and fill their cells; other rows fill their cells on hover', async () => {
	await render(TableHarness, { selected: ['host-02'] });

	await expect.element(row('host-02')).toHaveAttribute('aria-selected', 'true');
	await expect.element(row('host-01')).toHaveAttribute('aria-selected', 'false');
	expect(page.getByRole('row').first().element().hasAttribute('aria-selected')).toBe(false);
	expect(fill('host-02')).toBe(color('var(--palta-color-state-selected)'));
	expect(getComputedStyle(row('host-02').element()).backgroundColor).toBe(transparent);
	expect(fill('host-01')).toBe(transparent);

	await userEvent.hover(row('host-01'));
	await expect.poll(() => fill('host-01')).toBe(color('var(--palta-color-state-hover)'));
	await userEvent.hover(row('host-02'));
	await expect.poll(() => fill('host-02')).toBe(color('var(--palta-color-state-selected)'));
	expect(fill('host-01')).toBe(transparent);
});

test('without a variant a table is a card: the card fill with the rows 4px inside it; a plain table has no surface', async () => {
	const { rerender } = await render(TableHarness);

	expect([container().dataset.variant, table().element().dataset.variant]).toEqual([
		'card',
		'card'
	]);
	let style = getComputedStyle(container());
	expect(style.backgroundColor).toBe(color('var(--palta-color-surface-card)'));
	expect(padding(style)).toEqual(['4px', '4px', '4px', '4px']);

	await rerender({ variant: 'plain' });
	expect([container().dataset.variant, table().element().dataset.variant]).toEqual([
		'plain',
		'plain'
	]);
	style = getComputedStyle(container());
	expect(style.backgroundColor).toBe(transparent);
	expect(padding(style)).toEqual(['0px', '0px', '0px', '0px']);
});

test.for([
	{ surface: 'dialog', surfaceFill: 'var(--palta-color-surface-overlay)' },
	{ surface: 'popover', surfaceFill: 'var(--palta-color-surface-overlay)' },
	{ surface: 'card', surfaceFill: 'var(--palta-color-surface-panel)' }
] as const)(
	'inside a $surface a table without a variant is plain, on the $surface fill',
	async ({ surface, surfaceFill }) => {
		await render(TableSurface, { surface });
		const unset = page.getByRole('table', { name: 'Unset' });
		await expect.element(unset).toBeVisible();
		const node = unset.element() as HTMLElement;
		const style = getComputedStyle(containerOf(node));
		const head = node.querySelector('th')!;

		expect([containerOf(node).dataset.variant, node.dataset.variant]).toEqual(['plain', 'plain']);
		expect(style.backgroundColor).toBe(transparent);
		expect(style.boxShadow).toBe('none');
		expect(getComputedStyle(head).backgroundColor).toBe(resolve(surfaceFill, head));
	}
);

test('a run of selected rows is one tile: square corners and no ring between its rows', async () => {
	await render(TableHarness, { selected: ['host-02', 'host-03'] });
	const [first, second] = ['host-02', 'host-03'].map((name) => getComputedStyle(firstCell(name)));
	const [firstRing, secondRing] = ['host-02', 'host-03'].map((name) =>
		getComputedStyle(firstCell(name), '::after')
	);
	// The ring's top edge and the lit top are inset 0 1px shadows; the ring's bottom edge is 0 -1px.
	const top = /(^|\s)0px 1px 0px 0px inset/;
	const bottom = /(^|\s)0px -1px 0px 0px inset/;

	for (const style of [first, firstRing])
		expect([style.borderStartStartRadius, style.borderEndStartRadius]).toEqual(['6px', '0px']);
	for (const style of [second, secondRing])
		expect([style.borderStartStartRadius, style.borderEndStartRadius]).toEqual(['0px', '6px']);
	expect(firstRing.boxShadow).toMatch(top);
	expect(firstRing.boxShadow).not.toMatch(bottom);
	expect(secondRing.boxShadow).not.toMatch(top);
	expect(secondRing.boxShadow).toMatch(bottom);
});

test('a selected row in a one-column table draws its ring on every side', async () => {
	await render(TableSurface, { surface: 'dialog', selected: true });
	const cell = page.getByRole('cell', { name: 'host-01' }).first();
	await expect.element(cell).toBeVisible();
	const ring = getComputedStyle(cell.element(), '::after').boxShadow;

	const offsets = { top: '0px 1px', bottom: '0px -1px', start: '1px 0px', end: '-1px 0px' };
	for (const [side, offset] of Object.entries(offsets))
		expect(ring, side).toMatch(new RegExp(`(^|\\s)${offset} 0px 0px inset`));
});

test('in both variants every body cell, in a selected row or not, spans the column of its header cell', async () => {
	const { rerender } = await render(TableHarness, { selected: ['host-02'] });
	const node = table().element() as HTMLTableElement;

	for (const variant of ['card', 'plain'] as const) {
		await rerender({ variant });
		const [head, ...body] = [node.tHead!, ...node.tBodies].flatMap((group) => [...group.rows]);
		const heads = [...head.cells].map(rect);
		for (const row of body) {
			const cells = [...row.cells].map(rect);
			cells.forEach((cell, index) => {
				const what = `${variant} ${row.dataset.testid} column ${index + 1}`;
				near(cell.left, heads[index].left, `${what} start`);
				near(cell.right, heads[index].right, `${what} end`);
			});
			near(cells.at(-1)!.right, rect(row).right, `${variant} ${row.dataset.testid} last cell end`);
		}
	}
});

test('a sticky header stays at the top of the card, in the card fill and underlined, while the rows scroll', async () => {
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
	expect(style.backgroundColor).toBe(color('var(--palta-color-surface-card)'));
	expect(style.borderBottomWidth).toBe('1px');
	expect(style.borderBottomColor).toBe(color('var(--palta-color-border-subtle)'));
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
	expect(getComputedStyle(cell()).backgroundColor).toBe(transparent);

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

test('the header row is --palta-control-md tall; comfortable rows are 36px and compact rows --palta-control-md', async () => {
	const { rerender } = await render(TableHarness);
	const heights = () =>
		page
			.getByRole('row')
			.all()
			.slice(0, 3)
			.map((item) => rect(item.element()).height);
	const controlHeight = px('var(--palta-control-md)');

	expect(heights()).toEqual([controlHeight, 36, 36]);
	await rerender({ density: 'compact' });
	expect(heights()).toEqual([controlHeight, controlHeight, controlHeight]);
});

test('on a coarse pointer, comfortable and compact rows are at least --palta-row-h tall', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	const { rerender } = await render(TableHarness);
	const floor = px('var(--palta-row-h)');

	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	expect(rect(row('host-01').element()).height).toBeGreaterThanOrEqual(floor);
	await rerender({ density: 'compact' });
	expect(rect(row('host-01').element()).height).toBeGreaterThanOrEqual(floor);
});

test('a table wider than its container scrolls inside it, not the page, and fades the far edge, as deep as the content past the edge where scroll-driven animations exist', async () => {
	await render(TableHarness, { width: 'calc(var(--palta-space-12) * 5)', stickyHeader: null });
	const view = viewport();
	const frame = page.getByTestId('frame').element();

	expect(container().dataset.stickyHeader, 'a card table sticks by default').toBe('');
	expect(view.scrollWidth).toBeGreaterThan(view.clientWidth);
	expect(rect(container()).width).toBe(frame.clientWidth - 32);
	expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
	await expect.poll(() => container().hasAttribute('data-overflow-x-end')).toBe(true);
	expect(container().hasAttribute('data-overflow-x-start')).toBe(false);
	expect(getComputedStyle(view).maskImage).not.toBe('none');

	view.scrollLeft = view.scrollWidth;
	await expect.poll(() => container().hasAttribute('data-overflow-x-start')).toBe(true);
	expect(container().hasAttribute('data-overflow-x-end')).toBe(false);

	if (!CSS.supports('animation-timeline: scroll()')) return;
	const size = Number.parseFloat(
		getComputedStyle(container()).getPropertyValue('--palta-scroll-area-fade')
	);
	const start = () =>
		Number.parseFloat(getComputedStyle(view).getPropertyValue('--palta-scroll-area-fade-x-start'));
	view.scrollLeft = Math.round(size / 2);
	await expect.poll(() => Math.abs(start() - Math.round(size / 2))).toBeLessThanOrEqual(1);
});

test('long text ends in an ellipsis at the max width set on the cell', async () => {
	await render(TableHarness, { longName: true });
	const cell = row(long).getByText(long).element() as HTMLElement;
	const style = getComputedStyle(cell);

	expect(rect(cell).width).toBeLessThanOrEqual(144);
	expect(cell.scrollWidth).toBeGreaterThan(cell.clientWidth);
	expect(style.textOverflow).toBe('ellipsis');
	expect(style.whiteSpace).toBe('nowrap');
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

test('a selected row draws the subtle edge at both ends', async () => {
	await render(TableHarness, { selected: ['host-02'] });
	await expect.element(row('host-02')).toHaveAttribute('aria-selected', 'true');
	const cells = [...(row('host-02').element() as HTMLTableRowElement).cells];

	for (const [end, cell] of [
		['first', cells[0]],
		['last', cells.at(-1)!]
	] as const) {
		const subtle = resolve('var(--palta-color-border-subtle)', cell);
		// The edge at the row's end is the subtle layer offset along the inline axis.
		const side = layers(getComputedStyle(cell, '::after').boxShadow).filter(
			(layer) => layer.startsWith(subtle) && !layer.slice(subtle.length).startsWith(' 0px')
		);
		expect(side, end).toHaveLength(1);
	}
});

test('a link in a body cell takes the pointer 24px tall around its middle', async () => {
	await render(TableLinksHarness);
	const link = page.getByRole('link', { name: 'nightly-2026-11-17' }).element();
	const box = rect(link);
	const x = box.left + box.width / 2;
	const reach = (24 - box.height) / 2;

	expect(box.height).toBeLessThan(24);
	expect(link.contains(document.elementFromPoint(x, box.top - reach + 0.5))).toBe(true);
	expect(link.contains(document.elementFromPoint(x, box.top - reach - 1.5))).toBe(false);
});

test('a HoverCard trigger alone in a cell takes the pointer 24px tall around its middle, and one after a link in its cell keeps its box', async () => {
	await render(TableLinksHarness);
	const alone = page.getByRole('button', { name: 'weekly', exact: true }).element();
	const after = page.getByRole('button', { name: 'pinned', exact: true }).element();
	const box = rect(alone);
	const reach = (24 - box.height) / 2;

	expect(box.height).toBeLessThan(24);
	expect(hitsAround(alone, reach - 0.5).top, 'alone in its cell').toBe(true);
	expect(hitsAround(after, 1).top, 'after a link').toBe(false);
});

test('a Button link in a cell gets no hit area from the cell rule', async () => {
	await render(TableLinksHarness);
	const button = page.getByRole('link', { name: 'Download' }).element();

	expect(button.getAttribute('data-slot')).toBe('button');
	expect(getComputedStyle(button, '::before').content).toBe('none');
});

test('a full example has no axe violations in every theme and both variants', async () => {
	const full = { selected: ['host-02'], onSort: () => {}, sorts: { name: 'ascending' as const } };
	await expectNoAxe(TableHarness, [full, { ...full, variant: 'plain' }, { rows: 0 }]);
});

/** One inset shadow layer as the cell computes it. */
const inset = (offsets: string, color: string, cell: Element) =>
	computed('box-shadow', `inset ${offsets} ${color}`, cell);

async function closeContextMenu() {
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
}

test('the row of an open context menu fills its cells and draws a 1px edge on them', async () => {
	await render(TableContextHarness);
	await openContextMenu(firstCell('host-02'), 'Actions for host-02');
	const tr = row('host-02').element() as HTMLTableRowElement;
	const own = getComputedStyle(tr);
	expect([own.backgroundColor, own.boxShadow]).toEqual([transparent, 'none']);

	const cells = [...tr.cells];
	for (const cell of cells)
		expect(getComputedStyle(cell).backgroundColor).toBe(color('var(--palta-color-state-hover)'));
	const [first, last] = [cells[0], cells.at(-1)!];
	const firstEdge = layers(getComputedStyle(first, '::after').boxShadow);
	for (const offsets of ['0 1px 0', '0 -1px 0', '1px 0 0'])
		expect(firstEdge, offsets).toContain(inset(offsets, targetEdge(first), first));
	expect(layers(getComputedStyle(last, '::after').boxShadow)).toContain(
		inset('-1px 0 0', targetEdge(last), last)
	);
});

test('no line doubles the edge of an open context menu row: body lines, a selected neighbour, the header and the footer', async () => {
	const plain = await render(TableContextHarness, { variant: 'plain', selected: ['host-03'] });
	await openContextMenu(firstCell('host-02'), 'Actions for host-02');
	expect(getComputedStyle(firstCell('host-01'), '::before').backgroundColor, 'line above').toBe(
		transparent
	);
	const below = firstCell('host-03');
	const ring = layers(getComputedStyle(below, '::after').boxShadow);
	for (const top of ['var(--palta-color-border-subtle)', 'var(--palta-color-edge-light)'])
		expect(ring, top).not.toContain(inset('0 1px 0', top, below));
	expect(ring).toContain(inset('0 -1px 0', 'var(--palta-color-border-subtle)', below));
	await closeContextMenu();
	await plain.unmount();

	await render(TableContextHarness, { footer: true });
	const head = page.getByTestId('header-region').element();
	const foot = page.getByTestId('footer-region').element();
	expect(getComputedStyle(head).borderBottomColor).not.toBe(transparent);
	await openContextMenu(firstCell('host-01'), 'Actions for host-01');
	expect(getComputedStyle(head).borderBottomColor, 'header line').toBe(transparent);
	await closeContextMenu();
	expect(getComputedStyle(foot).borderTopColor).not.toBe(transparent);
	await openContextMenu(firstCell('host-04'), 'Actions for host-04');
	expect(getComputedStyle(foot).borderTopColor, 'footer line').toBe(transparent);
});

test('the scroll container declares the body row height: 36px, --palta-control-md when compact, and the coarse pointer height', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	const { rerender } = await render(TableHarness);
	expect(bodyRowHeight(table().element())).toBe(36);

	await rerender({ density: 'compact' });
	expect(bodyRowHeight(table().element())).toBe(px('var(--palta-control-md)'));

	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	for (const density of ['comfortable', 'compact'] as const) {
		await rerender({ density });
		expect(bodyRowHeight(table().element()), density).toBe(rect(row('host-01').element()).height);
		expect(bodyRowHeight(table().element()), density).toBeGreaterThanOrEqual(
			px('var(--palta-row-h)')
		);
	}
});

/** The cell content wrapper of a row created with `enter`. */
const contentOf = (cell: Element) => {
	const found = cell.firstElementChild;
	if (found?.getAttribute('data-slot') !== 'table-cell-content')
		throw new Error('the cell holds no content wrapper');
	return found as HTMLElement;
};

/** Each cell's opacity times its content wrapper's, and their translations. */
const looks = (tr: HTMLTableRowElement) =>
	[...tr.cells].map((cell) => {
		const wrapper = cell.firstElementChild;
		const [own, inner] = [getComputedStyle(cell), wrapper && getComputedStyle(wrapper)];
		return {
			opacity: Number(own.opacity) * Number(inner?.opacity ?? 1),
			translate: [own.translate, inner?.translate ?? 'none']
		};
	});

test('a row created with enter is marked until its own height animation ends, and keeps its cell content after', async () => {
	const { rerender } = await render(TableHarness, { rows: 2, enter: true, panel: '10s' });
	await rerender({ rows: 3 });
	const tr = row('host-03').element() as HTMLTableRowElement;
	expect(tr.hasAttribute('data-entering'), 'marked from creation').toBe(true);
	const checkbox = page.getByRole('checkbox', { name: 'Select host-03' }).element();
	const wrapper = contentOf(tr.cells[1]);

	// The animations inside the row end first; their animationend events bubble to the row.
	finish(
		tr.getAnimations({ subtree: true }).filter((a) => (a.effect as KeyframeEffect).target !== tr)
	);
	await frames(2);
	expect(tr.hasAttribute('data-entering'), 'marked while its height grows').toBe(true);

	finish(tr.getAnimations());
	await expect
		.poll(() => tr.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
	expect(page.getByRole('checkbox', { name: 'Select host-03' }).element()).toBe(checkbox);
	expect(contentOf(tr.cells[1]), 'the same wrapper for the life of the row').toBe(wrapper);
});

/**
 * Fails unless the row is at its full 36px and its cells at full opacity and in place, as first
 * rendered and in the first frame.
 */
async function expectInFullFromFirstFrame(tr: HTMLTableRowElement) {
	const still = looks(tr).map(() => ({ opacity: 1, translate: ['none', 'none'] }));
	expect(rect(tr).height, 'height as first rendered').toBe(36);
	expect(looks(tr), 'as first rendered').toEqual(still);
	await frame();
	expect(rect(tr).height, 'height in the first frame').toBe(36);
	expect(looks(tr), 'in the first frame').toEqual(still);
}

test('under reduced motion the mark of a row created with enter clears; with a data-rm ancestor the row shows at full height and opacity from its first frame', async () => {
	onTestFinished(async () => {
		await commands.emulateReducedMotion(false);
	});
	await commands.emulateReducedMotion(true);
	let screen = await render(TableHarness, { rows: 2, enter: true });
	await screen.rerender({ rows: 3 });
	const reduced = row('host-03').element();
	expect(reduced.hasAttribute('data-entering')).toBe(true);
	await expect
		.poll(() => reduced.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
	await screen.unmount();
	await commands.emulateReducedMotion(false);

	// Without actions, so every cell shows its content.
	screen = await render(TableHarness, {
		rows: 2,
		enter: true,
		reducedMotion: true,
		panel: '10s',
		actions: false
	});
	await screen.rerender({ rows: 3 });
	const tr = row('host-03').element() as HTMLTableRowElement;
	expect(tr.hasAttribute('data-entering')).toBe(true);
	await expectInFullFromFirstFrame(tr);
	await expect
		.poll(() => tr.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
});

test('under prefers-reduced-motion a row created with enter shows at full height and opacity from its first frame', async () => {
	onTestFinished(async () => {
		await commands.emulateReducedMotion(false);
	});
	await commands.emulateReducedMotion(true);
	// Without actions, so every cell shows its content.
	const { rerender } = await render(TableHarness, {
		rows: 2,
		enter: true,
		panel: '10s',
		actions: false
	});
	await rerender({ rows: 3 });
	const tr = row('host-03').element() as HTMLTableRowElement;
	expect(tr.hasAttribute('data-entering')).toBe(true);
	await expectInFullFromFirstFrame(tr);
});

test('once a row created with enter has grown, its cells clip and end in an ellipsis as in any row, a lone checkbox keeps its place, and the actions stay hidden', async () => {
	await render(TableHarness, { rows: 2, enter: true, longName: true });
	const tr = row(long).element() as HTMLTableRowElement;
	finish(table().element().getAnimations({ subtree: true }));
	await expect
		.poll(() => tr.hasAttribute('data-entering'), { message: 'the arrival ends' })
		.toBe(false);
	for (const cell of tr.cells) expect(cell.children).toHaveLength(1);

	// The cell clips the name and ends it in an ellipsis at its max width, as in any row, and the
	// wrapper clips nothing.
	const cell = tr.cells[1];
	const style = getComputedStyle(cell);
	expect(rect(cell).width).toBeLessThanOrEqual(144);
	expect(cell.scrollWidth).toBeGreaterThan(cell.clientWidth);
	expect([style.overflowX, style.textOverflow, style.whiteSpace]).toEqual([
		'hidden',
		'ellipsis',
		'nowrap'
	]);
	expect(getComputedStyle(contentOf(cell)).overflowX).toBe('visible');

	// A checkbox alone in its cell sits in the middle of the row, in a column that fits it.
	const checkbox = page.getByRole('checkbox', { name: `Select ${long}` }).element();
	const box = rect(checkbox);
	expect(getComputedStyle(checkbox).display).toBe('block');
	const middle = rect(tr.cells[0]).top + tr.cells[0].clientHeight / 2;
	expect(Math.abs(box.top + box.height / 2 - middle)).toBeLessThan(0.5);
	expect(Math.abs(rect(tr.cells[0]).width - box.width - 24)).toBeLessThan(1);

	// The actions show only while the pointer is over the row.
	const trigger = page.getByRole('button', { name: `Actions for ${long}` }).element();
	/** The opacity the trigger shows at: its own times that of each element up to its cell. */
	const shownAt = () => {
		let value = 1;
		for (let el: Element | null = trigger; el && el !== tr; el = el.parentElement)
			value *= Number(getComputedStyle(el).opacity);
		return value;
	};
	await page.getByRole('textbox', { name: 'Start' }).hover();
	(page.getByRole('textbox', { name: 'Start' }).element() as HTMLInputElement).focus();
	expect(shownAt()).toBe(0);
	await userEvent.hover(row(long));
	expect(shownAt()).toBe(1);
});

test('in forced colors a hovered sort button has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(TableHarness, {
		onSort: () => {},
		sorts: { name: 'ascending', region: 'none', size: 'none' }
	});

	await userEvent.hover(sortButton('Region'));
	expect(sortButton('Region').element().matches(':hover')).toBe(true);
	expect(lines(sortButton('Region').element())).toContainEqual(line(system('Highlight')));
});

test('in forced colors a checked checkbox in a selected row shows its mark', async (context) => {
	await forcedColors(context);
	await render(TableHarness, { selected: ['host-02'] });
	const header = page.getByRole('checkbox', { name: 'Select all hosts' });
	const checkbox = page.getByRole('checkbox', { name: 'Select host-02' });
	await expect.element(checkbox).toBeChecked();
	await hoverStart();

	// The header checkbox is in no selected row, so its mark proves that ink() counts a drawn mark.
	expect(await ink(header.element() as HTMLElement), 'header').toBeGreaterThan(0);
	expect(await ink(checkbox.element() as HTMLElement), 'selected row').toBeGreaterThan(0);
});

/** A part of the `build` row of `TableSelectedHarness`, found by `selector`. */
function selectedPart(selector: string) {
	const node = row('build').element().querySelector<HTMLElement>(selector);
	if (!node) throw new Error(`the selected row has no ${selector}`);
	return node;
}

test('in forced colors the controls of a selected row take forced-color-adjust auto, and a checked Checkbox and a disabled pressed Toggle keep none', async (context) => {
	await forcedColors(context);
	await render(TableSelectedHarness);

	for (const [name, node] of [
		['link Button', control('link', 'Open')],
		['loading link Button', selectedPart('a.palta-button[data-loading]')],
		['ghost Button', control('button', 'Actions for build.log')],
		['unchecked Checkbox', control('checkbox', 'Share build.log')],
		['Select box', fieldBox(control('combobox', 'Level'), '.palta-select')],
		['select without a box', control('combobox', 'Format')],
		['Input box', fieldBox(control('textbox', 'Label'), '.palta-input')],
		['Textarea', control('textbox', 'Note')]
	] as const)
		expect.soft(adjust(node), name).toBe('auto');
	expect.soft(adjust(control('checkbox', 'Keep build.log')), 'checked Checkbox').toBe('none');
	expect.soft(adjust(control('button', 'Lock')), 'disabled pressed Toggle').toBe('none');
});

test('in forced colors the Buttons of a selected row are ButtonText on ButtonFace, a disabled one GrayText on ButtonFace, and a disabled pressed Toggle keeps its GrayText fill and Canvas text', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);

	for (const [name, node] of [
		['ghost', control('button', 'Actions for build.log')],
		['soft', control('button', 'Retry')],
		['link', control('link', 'Open')],
		['loading link', selectedPart('a.palta-button[data-loading]')]
	] as const) {
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name} face`).toBe(system('ButtonFace'));
		expect.soft(style.color, `${name} text`).toBe(system('ButtonText'));
	}
	const disabled = getComputedStyle(control('button', 'Delete'));
	expect.soft(disabled.backgroundColor, 'disabled face').toBe(system('ButtonFace'));
	expect.soft(disabled.color, 'disabled text').toBe(system('GrayText'));
	const lock = getComputedStyle(control('button', 'Lock'));
	expect.soft(lock.backgroundColor, 'disabled pressed Toggle fill').toBe(system('GrayText'));
	expect.soft(lock.color, 'disabled pressed Toggle text').toBe(system('Canvas'));
});

test('in forced colors the Input, Select and Textarea boxes in a selected row are Field with FieldText, the options of a select without a box FieldText, and a disabled field has GrayText text', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);

	for (const [name, node] of [
		['Input', fieldBox(control('textbox', 'Label'), '.palta-input')],
		['Select', fieldBox(control('combobox', 'Level'), '.palta-select')],
		['Textarea', control('textbox', 'Note')]
	] as const) {
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name} fill`).toBe(system('Field'));
		expect.soft(style.color, `${name} text`).toBe(system('FieldText'));
	}
	const option = control('combobox', 'Format').querySelector('option');
	if (!option) throw new Error('the select has no option');
	expect.soft(getComputedStyle(option).color, 'option text').toBe(system('FieldText'));
	for (const [name, text] of disabledFieldText(row('build')))
		expect.soft(text, `${name} text`).toBe(system('GrayText'));
});

test('in forced colors an unread dot in a selected row is HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);
	const dot = row('deploy').element().querySelector('.palta-list-row-unread > .palta-count-dot');
	if (!dot) throw new Error('the row has no unread dot');

	expect(getComputedStyle(dot).backgroundColor).toBe(system('HighlightText'));
});

test('in forced colors a focused native Select in a selected row has its ring in HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);
	const level = page.getByRole('combobox', { name: 'Level', exact: true });

	// Tab from the checkbox before it, so the select takes keyboard focus.
	control('checkbox', 'Share build.log').focus();
	await userEvent.tab();
	await expect.element(level).toHaveFocus();
	expect(level.element().matches(':focus-visible')).toBe(true);
	expect(outline(fieldBox(level.element(), '.palta-select'))).toEqual([
		'solid',
		'2px',
		'2px',
		system('HighlightText')
	]);
});

test('in forced colors a focused invalid native Select in a selected row has its ring in HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);
	const priority = page.getByRole('combobox', { name: 'Priority', exact: true });

	// Tab from the select before it, so the invalid select takes keyboard focus.
	control('combobox', 'Level').focus();
	await userEvent.tab();
	await expect.element(priority).toHaveFocus();
	expect(priority.element().matches(':focus-visible')).toBe(true);
	expect(outline(fieldBox(priority.element(), '.palta-select'))).toEqual([
		'solid',
		'2px',
		'2px',
		system('HighlightText')
	]);
});

test('in forced colors a focused Button in the end of an Input in a selected row has its ring in CanvasText', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);

	control('textbox', 'Filter').focus();
	await userEvent.tab();
	const clear = page.getByRole('button', { name: 'Clear filter', exact: true });
	expect(await ringColor(clear)).toBe(system('CanvasText'));
});

test('in forced colors a HoverCard term in an app color in a selected row is HighlightText with no backplate', async (context) => {
	const system = await forcedColors(context);
	await render(TableSelectedHarness);

	const term = control('button', 'retention window');
	// Under auto, Chromium paints a Canvas backplate behind the text, on the row's Highlight.
	expect.soft(adjust(term), 'forced-color-adjust').toBe('none');
	expect.soft(getComputedStyle(term).color, 'text').toBe(system('HighlightText'));
});
