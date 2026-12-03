import { afterEach, expect, onTestFinished, test } from 'vitest';
import { commands, page, utils } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { frame, hitsAround, hoverStart } from '../shared.test.utils.js';
import { computed, contentBox, near, rect, resolve } from '../style.test.utils.js';
import TableFlatHarness from './TableFlatHarness.test.svelte';
import TableFullHarness from './TableFullHarness.test.svelte';
import TableStackHarness from './TableStackHarness.test.svelte';
import TableStickyHarness from './TableStickyHarness.test.svelte';
import TableWidthHarness, { longText, longWord } from './TableWidthHarness.test.svelte';
import {
	bodyRowHeight,
	containerOf,
	expectSameBoxes,
	px,
	row,
	table,
	textStart,
	transparent,
	viewportOf
} from './table.test.utils.js';

const display = (node: Element) => getComputedStyle(node).display;
const lineHeight = (node: Element) => Number.parseFloat(getComputedStyle(node).lineHeight);

/** The `display` and `flex-wrap` of a stacked body row. */
const flexLine = (node: Element) => {
	const { display, flexWrap } = getComputedStyle(node);
	return [display, flexWrap];
};

/** Whether two boxes share a line: they overlap on the block axis. */
const sameLine = (a: DOMRect, b: DOMRect) => a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** The visible label a stacked fact or line cell renders before its value. */
function labelOf(cell: Element) {
	const label = cell.querySelector('[data-slot="table-cell-label"]');
	if (!label) throw new Error('the cell has no table-cell-label');
	return label as HTMLElement;
}

/** The innermost span of a cell outside its label: the value the harness renders. */
function valueOf(cell: Element) {
	const spans = [...cell.querySelectorAll('span')].filter(
		(span) => span.children.length === 0 && !span.closest('[aria-hidden="true"]')
	);
	const value = spans.at(-1);
	if (!value) throw new Error('the cell renders no value');
	return value;
}

/** The opacity an element shows at: its own times that of each element up to `until`. */
function shownAt(node: Element, until: Element) {
	let value = 1;
	for (let el: Element | null = node; el && el !== until; el = el.parentElement)
		value *= Number(getComputedStyle(el).opacity);
	return value;
}

/** The box of every header cell and of every cell of the first body row, relative to the table. */
function cellBoxes(node: HTMLTableElement) {
	const origin = rect(node);
	return [...node.tHead!.rows[0].cells, ...node.tBodies[0].rows[0].cells].map((cell) => {
		const box = rect(cell);
		return [box.left - origin.left, box.top - origin.top, box.width, box.height];
	});
}

afterEach(hoverStart);

test('with stack the table sits in a frame and every part writes its role; without stack, neither', async () => {
	const { rerender } = await render(TableStackHarness, { width: '800px', expanded: ['host-02'] });
	const node = () => table('Hosts');
	const parts = (selector: string) =>
		[...node().querySelectorAll(selector)].map((el) => el.getAttribute('role'));

	const frame = containerOf(node()).parentElement!;
	expect(frame.dataset.slot).toBe('table-frame');
	expect(frame.classList.contains('palta-table-frame')).toBe(true);
	expect([containerOf(node()).dataset.stack, node().dataset.stack]).toEqual(['', '']);
	expect(node().getAttribute('role')).toBe('table');
	expect(parts('thead, tbody, tfoot')).toEqual(['rowgroup', 'rowgroup', 'rowgroup']);
	const rows = parts('tr');
	expect(rows, 'the header, five rows, a detail and the footer').toHaveLength(8);
	expect(new Set(rows)).toEqual(new Set(['row']));
	expect(new Set(parts('th'))).toEqual(new Set(['columnheader']));
	expect(new Set(parts('td'))).toEqual(new Set(['cell']));

	await rerender({ rows: 0 });
	const empty = node().querySelector('[data-slot="table-empty"]')!;
	expect([empty.getAttribute('role'), empty.querySelector('td')?.getAttribute('role')]).toEqual([
		'row',
		'cell'
	]);

	await rerender({ rows: 5, stack: false });
	expect(document.querySelector('[data-slot="table-frame"]')).toBeNull();
	expect(containerOf(node()).hasAttribute('data-stack')).toBe(false);
	expect(node().hasAttribute('data-stack')).toBe(false);
	expect(parts('thead, tbody, tfoot, tr, th, td').filter(Boolean), 'roles').toEqual([]);
	expect(node().getAttribute('role')).toBeNull();
});

test('below 600px of frame a row is an item: checkbox, title, actions and details on the first line, the state and two facts on the second, then one line each, every fact and line after its label', async () => {
	const { rerender } = await render(TableStackHarness, { expanded: ['host-02'] });
	const node = table('Hosts');
	for (const part of [node, node.tHead!, node.tBodies[0], node.tFoot!])
		expect(display(part), part.tagName).toBe('block');
	expect(flexLine(row('row-01')), 'a wrapping flex line').toEqual(['flex', 'wrap']);

	const item = row('row-01');
	const [check, title, state, region, size, pool, uptime, created, , actions, details] = [
		...item.cells
	].map(rect);
	for (const [name, box] of [
		['checkbox', check],
		['actions', actions],
		['details', details]
	] as const)
		expect(sameLine(box, title), `${name} on the title's line`).toBe(true);
	expect(check.right, 'checkbox before title').toBeLessThanOrEqual(title.left + 0.5);
	expect(title.right, 'title before actions').toBeLessThanOrEqual(actions.left + 0.5);
	expect(actions.right, 'actions before details').toBeLessThanOrEqual(details.left + 0.5);
	expect(details.right, 'details inside the item').toBeLessThanOrEqual(rect(item).right + 0.5);

	const firstLine = Math.max(check.bottom, title.bottom, actions.bottom, details.bottom);
	for (const [name, box] of [
		['state', state],
		['region', region],
		['size', size]
	] as const) {
		expect(box.top, `${name} under the first line`).toBeGreaterThanOrEqual(firstLine - 0.5);
		expect(sameLine(box, state), `${name} on the state's line`).toBe(true);
	}
	expect(state.right, 'state before the first fact').toBeLessThanOrEqual(region.left + 0.5);
	expect(region.right, 'first fact before the second').toBeLessThanOrEqual(size.left + 0.5);

	// The third fact goes on a line of its own, as the lines after it do.
	let above = Math.max(state.bottom, region.bottom, size.bottom);
	for (const [name, box] of [
		['third fact', pool],
		['uptime', uptime],
		['created', created]
	] as const) {
		expect(box.top, `${name} on a line of its own`).toBeGreaterThanOrEqual(above - 0.5);
		above = box.bottom;
	}

	for (const index of [3, 4, 5, 6, 7]) {
		const cell = item.cells[index];
		const label = labelOf(cell);
		const value = valueOf(cell);
		expect(label.checkVisibility(), `label ${label.textContent} shows`).toBe(true);
		expect(rect(label).right, `label ${label.textContent} before its value`).toBeLessThanOrEqual(
			rect(value).left + 0.5
		);
		expect(
			sameLine(rect(label), rect(value)),
			`label ${label.textContent} on its value's line`
		).toBe(true);
	}
	expect(labelOf(item.cells[3]).textContent?.trim()).toBe('Region');

	const view = viewportOf(node);
	expect(view.scrollWidth, 'no sideways scroll').toBeLessThanOrEqual(view.clientWidth);

	// An open detail spans the item's width under it.
	const owner = rect(row('row-02'));
	const detail = row('row-02').nextElementSibling as HTMLTableRowElement;
	expect(detail.dataset.slot).toBe('table-detail');
	near(rect(detail.cells[0]).left, owner.left, 'detail start');
	near(rect(detail.cells[0]).right, owner.right, 'detail end');
	expect(rect(detail).top).toBeGreaterThanOrEqual(owner.bottom - 0.5);

	// A title longer than two lines of the item stops at two.
	await rerender({ longTitle: true });
	const long = row('row-01').cells[1];
	const height = contentBox(long).height;
	expect(height, 'two lines at most').toBeLessThanOrEqual(2 * lineHeight(long) + 1);
	expect(height, 'more than one line').toBeGreaterThan(1.5 * lineHeight(long));
});

test('stacked, the lone checkbox of an item takes the pointer 4px past its box, which its cell does not cut', async () => {
	await render(TableStackHarness);
	const box = page.getByRole('checkbox', { name: 'Select host-01', exact: true }).element();
	const around = hitsAround(box, 3);

	expect([around.top, around.left], '3px above and before').toEqual([true, true]);
	const out = hitsAround(box, 5);
	expect([out.top, out.left], '5px above and before').toEqual([false, false]);
});

test('stacked, the details button of an item takes its whole hit area, which its cell does not cut', async () => {
	await render(TableStackHarness);
	const button = page.getByRole('button', { name: 'Details of host-01', exact: true }).element();
	(button as HTMLElement).style.setProperty('--palta-button-hit', '44px');

	expect(hitsAround(button, 7.5).top, '7.5px above').toBe(true);
});

test('stacked, a link in the title takes the pointer up to 8px above the first line of the title, which still stops at two lines', async () => {
	const { rerender } = await render(TableStackHarness, { titleLink: true });
	const link = page.getByRole('link', { name: 'host-01', exact: true }).element() as HTMLElement;
	link.style.setProperty('--palta-table-link-hit', '44px');
	const cell = row('row-01').cells[1];
	const edge = rect(cell).top + Number.parseFloat(getComputedStyle(cell).paddingBlockStart);
	const box = rect(link);

	expect(
		link.contains(document.elementFromPoint(box.left + box.width / 2, edge - 7.5)),
		'7.5px above the content edge of the title'
	).toBe(true);

	await rerender({ titleLink: false, longTitle: true });
	const long = row('row-01').cells[1];
	near(rect(long).height, 8 + 2 * lineHeight(long), 'two lines with 8px of room above', 0.5);
});

test('stacked, on a coarse pointer an action button takes the pointer 2px under its box, short of the next line', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(TableStackHarness);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const button = page.getByRole('button', { name: 'Actions for host-01', exact: true }).element();
	button.scrollIntoView({ block: 'center' });

	expect(hitsAround(button, 1).bottom, '1px under').toBe(true);
	expect(hitsAround(button, 3).bottom, '3px under').toBe(false);
});

test("stacked, on a coarse pointer an item's checkbox takes the pointer from the item's top edge to 2px under its cell", async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(TableStackHarness);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const checkbox = page.getByRole('checkbox', { name: 'Select host-01', exact: true }).element();
	checkbox.scrollIntoView({ block: 'center' });
	const box = rect(checkbox);
	const x = box.left + box.width / 2;
	const top = rect(row('row-01')).top;
	const bottom = rect(checkbox.closest('td')!).bottom;
	const hits = (y: number) => checkbox.contains(document.elementFromPoint(x, y));

	expect(hits(top + 1), "1px under the item's top").toBe(true);
	expect(hits(bottom + 1), '1px under the cell').toBe(true);
	expect(hits(bottom + 3), '3px under the cell').toBe(false);
});

test('stacked, a cell with no role stays in the accessibility tree with no visible box', async () => {
	await render(TableStackHarness);
	const cell = page.getByRole('cell', { name: '7f3a-01', exact: true });
	await expect.element(cell).toBeInTheDocument();
	const box = rect(cell.element());
	const item = rect(row('row-01'));

	expect(box.width).toBeLessThanOrEqual(1);
	expect(box.height).toBeLessThanOrEqual(1);
	expect(box.left).toBeGreaterThanOrEqual(item.left - 0.5);
	expect(box.right).toBeLessThanOrEqual(item.right + 0.5);
	expect(box.top).toBeGreaterThanOrEqual(item.top - 0.5);
	expect(box.bottom).toBeLessThanOrEqual(item.bottom + 0.5);
});

test('a stack table in a frame of 600px or more lays out as without stack, labels hidden; at 599px it stacks', async () => {
	const { rerender } = await render(TableStackHarness, { width: '600px', stack: false });
	const before = cellBoxes(table('Hosts'));

	await rerender({ stack: true });
	const node = table('Hosts');
	expect(getComputedStyle(node.closest('[data-slot="table-frame"]')!).containerName).toBe(
		'palta-table'
	);
	expect(display(node.tBodies[0])).toBe('table-row-group');
	expect(display(row('row-01'))).toBe('table-row');
	expectSameBoxes(cellBoxes(node), before);
	for (const index of [3, 4, 5, 6, 7])
		expect(labelOf(row('row-01').cells[index]).checkVisibility(), `label ${index}`).toBe(false);

	await rerender({ width: '599px' });
	expect(display(node.tBodies[0])).toBe('block');
	expect(flexLine(row('row-01')), 'a wrapping flex line').toEqual(['flex', 'wrap']);
});

test('stacked, the row actions show without hover on a mouse or trackpad', async () => {
	const { rerender } = await render(TableStackHarness);
	const item = row('row-01');
	const restart = page.getByTestId('row-01').getByRole('button', { name: 'Restart' }).element();
	const menu = page.getByRole('button', { name: 'Actions for host-01' }).element();
	(page.getByRole('textbox', { name: 'Start' }).element() as HTMLInputElement).focus();

	expect(matchMedia('(hover: hover)').matches).toBe(true);
	expect(shownAt(restart, item)).toBe(1);
	expect(shownAt(menu, item)).toBe(1);

	await rerender({ width: '800px' });
	expect(shownAt(menu, row('row-01')), 'wide, they wait for the hover').toBe(0);
});

test('stacked, the header row shows the select-all checkbox and the sort buttons on one line, and keeps every other head in the accessibility tree', async () => {
	await render(TableStackHarness);
	const head = table('Hosts').tHead!.rows[0];
	const line = rect(head);
	const shown = [
		page.getByRole('checkbox', { name: 'Select all hosts' }).element(),
		page.getByRole('button', { name: 'Name' }).element(),
		page.getByRole('button', { name: 'Region' }).element()
	];

	expect(display(head)).toBe('flex');
	expect(line.height).toBe(px('var(--palta-control-md)', head));
	let end = -Infinity;
	for (const control of shown) {
		const box = rect(control);
		expect(control.checkVisibility(), control.textContent ?? '').toBe(true);
		expect(box.top).toBeGreaterThanOrEqual(line.top - 0.5);
		expect(box.bottom).toBeLessThanOrEqual(line.bottom + 0.5);
		expect(box.left, 'in source order').toBeGreaterThanOrEqual(end - 0.5);
		end = box.right;
	}
	for (const name of ['Status', 'Size', 'Pool', 'Uptime', 'Created', 'ID', 'Details']) {
		const cell = page.getByRole('columnheader', { name, exact: true });
		await expect.element(cell).toBeInTheDocument();
		const box = rect(cell.element());
		expect(Math.max(box.width, box.height), name).toBeLessThanOrEqual(1);
	}
});

test('a stacked table has the same accessibility tree as the same table wide', async () => {
	const { rerender } = await render(TableStackHarness, { width: '800px', expanded: ['host-02'] });
	const tree = () =>
		utils.aria.renderAriaTree(utils.aria.generateAriaTree(page.getByRole('table').element()));
	expect(display(table('Hosts').tBodies[0])).toBe('table-row-group');
	const wide = tree();

	await rerender({ width: '390px' });
	expect(display(table('Hosts').tBodies[0])).toBe('block');
	expect(tree()).toBe(wide);
});

test('stacked, a selected item draws its tile on the row box, and a run of selected items is one tile', async () => {
	await render(TableStackHarness, { selected: ['host-02', 'host-03', 'host-05'] });
	const selected = resolve('var(--palta-color-state-selected)', table('Hosts'));
	const corners = (id: string) => {
		const style = getComputedStyle(row(id));
		return [
			style.borderStartStartRadius,
			style.borderStartEndRadius,
			style.borderEndStartRadius,
			style.borderEndEndRadius
		];
	};

	for (const id of ['row-02', 'row-03', 'row-05']) {
		expect(getComputedStyle(row(id)).backgroundColor, id).toBe(selected);
		for (const cell of row(id).cells)
			expect(getComputedStyle(cell).backgroundColor, `${id} cell`).toBe(transparent);
	}
	expect(getComputedStyle(row('row-01')).backgroundColor).toBe(transparent);
	expect(corners('row-05')).toEqual(['6px', '6px', '6px', '6px']);
	expect(corners('row-02')).toEqual(['6px', '6px', '0px', '0px']);
	expect(corners('row-03')).toEqual(['0px', '0px', '6px', '6px']);
});

test('stacked, a row created with enter is at its rest height or moving smoothly toward it in every frame, never held at its floor, and its mark clears', async () => {
	const ms = 600;
	const { rerender } = await render(TableStackHarness, { enter: true, rows: 2, panel: `${ms}ms` });
	await rerender({ rows: 3 });
	const item = row('row-03');
	const floor = px('var(--palta-row-h)', item);
	// Each frame's time is its animation frame's timestamp, the time the animation runs on.
	const frames: { t: number; h: number }[] = [];
	const start = performance.now();
	let t = await frame();
	while (item.hasAttribute('data-entering') && performance.now() - start < ms * 4) {
		frames.push({ t, h: rect(item).height });
		t = await frame();
	}
	expect(item.hasAttribute('data-entering'), 'the mark clears').toBe(false);
	const rest = rect(item).height;
	expect(rest, 'taller than its floor').toBeGreaterThan(floor + 1);

	frames.forEach(({ t, h }, i) => {
		const what = `frame ${i}, ${Math.round(h)}px of ${Math.round(rest)}px`;
		expect(Math.abs(h - floor) <= 0.5 && h < rest - 0.5, `${what}: held at its floor`).toBe(false);
		if (i === 0 || Math.abs(h - rest) <= 0.5) return;
		// The reach of expectNoJump in the e2e motion helpers: six times the average speed, plus 1px.
		const reach = (rest * 6 * (t - frames[i - 1].t)) / ms + 1;
		expect(Math.abs(h - frames[i - 1].h), `${what}: its step`).toBeLessThanOrEqual(reach);
	});
});

test('stacked, the cells of a row created with enter fade in over several frames while the row keeps its mark; under reduced motion the row shows at once and the mark clears', async () => {
	onTestFinished(async () => {
		await commands.emulateReducedMotion(false);
	});
	const ms = 600;
	let screen = await render(TableStackHarness, { enter: true, rows: 2, quick: `${ms}ms` });
	await screen.rerender({ rows: 3 });
	expect(display(table('Hosts').tBodies[0]), 'stacked').toBe('block');
	let item = row('row-03');
	const shown = () => Number(getComputedStyle(item.cells[1]).opacity);
	const frames: { shown: number; marked: boolean }[] = [];
	const start = performance.now();
	while (performance.now() - start < ms * 2) {
		frames.push({ shown: shown(), marked: item.hasAttribute('data-entering') });
		if (frames.at(-1)!.shown > 0.99 && !frames.at(-1)!.marked) break;
		await frame();
	}
	const values = frames.map((f) => f.shown);
	expect(values[0], 'faded out in the first frame').toBeLessThan(0.99);
	expect(values.filter((v) => v > 0.01 && v < 0.99).length, 'frames fading in').toBeGreaterThan(2);
	values.forEach((v, i) =>
		expect(v, `frame ${i} rises`).toBeGreaterThanOrEqual((values[i - 1] ?? 0) - 0.01)
	);
	frames.forEach((f, i) => {
		if (f.shown < 0.99) expect(f.marked, `frame ${i}: marked while it fades`).toBe(true);
	});
	await expect
		.poll(() => item.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
	await screen.unmount();

	await commands.emulateReducedMotion(true);
	screen = await render(TableStackHarness, { enter: true, rows: 2, quick: `${ms}ms` });
	await screen.rerender({ rows: 3 });
	item = row('row-03');
	expect(shown(), 'shown at once').toBe(1);
	await frame();
	expect(shown(), 'shown in the first frame').toBe(1);
	await expect
		.poll(() => item.hasAttribute('data-entering'), { message: 'the mark clears' })
		.toBe(false);
});

test('stacked, a fact is cut only when it is wider than the whole item: one that does not fit beside the others moves to a line of its own', async () => {
	await render(TableStackHarness, { longFacts: true });
	const node = table('Hosts');

	for (const item of node.tBodies[0].rows) {
		const inner = contentBox(item);
		const cells = [
			...item.querySelectorAll<HTMLElement>('[data-stack="state"], [data-stack="fact"]')
		];
		const boxes = cells.map(rect);
		boxes.forEach((box, index) => {
			const what = `${item.dataset.testid} ${cells[index].textContent?.trim()}`;
			expect(box.left, `${what} inside the item`).toBeGreaterThanOrEqual(inner.left - 0.5);
			expect(box.right, `${what} inside the item`).toBeLessThanOrEqual(inner.right + 0.5);
			for (const other of boxes.slice(index + 1))
				if (sameLine(box, other))
					expect(
						box.right <= other.left + 0.5 || other.right <= box.left + 0.5,
						`${what} beside the next cell on its line`
					).toBe(true);
			// A cut value takes the whole line: it was wider than the item.
			if (cells[index].scrollWidth > cells[index].clientWidth + 1)
				expect(box.width, `${what} is cut, so it fills its line`).toBeGreaterThanOrEqual(
					inner.width - 1
				);
		});
		const pool = item.cells[5];
		expect(pool.scrollWidth, 'the pool wider than the item is cut').toBeGreaterThan(
			pool.clientWidth
		);
	}
});

test('stacked, a plain table starts the text of each item on the content edge of the box around it', async () => {
	await render(TableWidthHarness, { box: '390px', few: true, stack: true, variant: 'plain' });
	expect(display(table('Jobs').tBodies[0])).toBe('block');
	const box = contentBox(page.getByTestId('box').element());

	for (const id of ['job-1', 'job-2', 'job-3'])
		near(textStart(row(id).cells[0]), box.left, `${id} title`, 0.5);
});

test('width="content" hugs the table: the card is the table plus its padding, plain is the table; full fills the box; stacked, the card fills its frame', async () => {
	const { rerender } = await render(TableWidthHarness, { few: true, width: 'content' });
	const box = () => rect(page.getByTestId('box').element()).width;
	const node = () => table('Jobs');
	const card = () => containerOf(node());

	expect([card().dataset.width, node().dataset.width]).toEqual(['content', 'content']);
	near(contentBox(card()).width, rect(node()).width, 'card around the table');
	expect(rect(card()).width).toBeLessThan(box() / 2);

	await rerender({ variant: 'plain' });
	near(rect(card()).width, rect(node()).width, 'plain is the table');
	expect(rect(card()).width).toBeLessThan(box() / 2);

	await rerender({ variant: undefined, width: 'full' });
	near(rect(card()).width, box(), 'full fills the box');
	near(rect(node()).width, viewportOf(node()).clientWidth, 'full table fills the card');

	await rerender({ width: 'content', stack: true });
	const frame = () => card().parentElement!;
	near(rect(frame()).width, box(), 'the frame fills the box');
	near(contentBox(card()).width, rect(node()).width, 'wide, the card hugs the table');

	await rerender({ box: '390px' });
	near(rect(card()).width, rect(frame()).width, 'stacked, the card fills the frame');
});

test('minWidth holds its column at that width in a squeezed table, which then scrolls inside its container', async () => {
	const { rerender } = await render(TableWidthHarness, { box: '320px', nameFloor: '200px' });
	const head = () => page.getByRole('columnheader', { name: 'Name' }).element();
	const view = viewportOf(table('Jobs'));

	expect(rect(head()).width).toBeGreaterThanOrEqual(200);
	expect(head().querySelector('.palta-table-head-floor')).not.toBeNull();
	expect(view.scrollWidth).toBeGreaterThan(view.clientWidth);
	const count = page.getByRole('columnheader', { name: 'Count' }).element();
	expect(count.querySelector('.palta-table-head-floor')).toBeNull();

	await rerender({ nameFloor: undefined });
	expect(head().querySelector('.palta-table-head-floor')).toBeNull();
	expect(rect(head()).width).toBeLessThan(200);
});

test('a two-line cell never breaks inside a word: a squeezed table keeps its longest word whole and scrolls', async () => {
	await render(TableWidthHarness, { box: '320px', description: `${longWord} ${longWord}` });
	const cell = row('job-1').cells[1];
	const lines = cell.querySelector<HTMLElement>('.palta-table-cell-lines');
	if (!lines) throw new Error('the cell renders no line box');
	const probe = document.createElement('span');
	probe.textContent = longWord;
	probe.style.cssText = 'position: absolute; white-space: nowrap; visibility: hidden';
	lines.append(probe);
	const word = rect(probe).width;
	probe.remove();

	expect(rect(lines).width).toBeGreaterThanOrEqual(word - 1);
	expect(lines.scrollWidth).toBeLessThanOrEqual(lines.clientWidth + 1);
	const view = viewportOf(table('Jobs'));
	expect(view.scrollWidth).toBeGreaterThan(view.clientWidth);
});

test('a two-line cell stops at two lines of long text, keeps its full text in the accessibility tree, and its row grows to fit', async () => {
	await render(TableWidthHarness, { descriptionFloor: '240px' });
	const lines = row('job-1').cells[1].querySelector<HTMLElement>('.palta-table-cell-lines');
	if (!lines) throw new Error('the cell renders no line box');
	const lh = lineHeight(lines);

	expect(rect(lines).height, 'two lines at most').toBeLessThanOrEqual(2 * lh + 0.5);
	expect(rect(lines).height, 'more than one line').toBeGreaterThan(1.5 * lh);
	expect(lines.scrollHeight, 'the rest is cut').toBeGreaterThan(lines.clientHeight + 1);
	await expect.element(page.getByRole('cell', { name: longText })).toBeInTheDocument();
	expect(rect(row('job-1')).height).toBeGreaterThan(rect(row('job-2')).height);
	expect(rect(row('job-2')).height, 'a short value keeps the row at 36px').toBe(36);
});

test('number, time and id columns set head and cells at the end in tabular numerals, id in the mono font; an explicit align wins over the type', async () => {
	await render(TableWidthHarness);
	const heads = [...table('Jobs').tHead!.rows[0].cells];
	const cells = [...row('job-1').cells];
	const style = (node: Element) => {
		const { textAlign, fontVariantNumeric } = getComputedStyle(node);
		return [textAlign, fontVariantNumeric];
	};

	for (const index of [2, 3, 4])
		for (const node of [heads[index], cells[index]])
			expect(style(node), `${node.tagName} ${index}`).toEqual(['end', 'tabular-nums']);
	for (const node of [heads[4], cells[4]])
		expect(getComputedStyle(node).fontFamily).toBe(
			computed('font-family', 'var(--palta-font-mono)', node)
		);
	expect(getComputedStyle(cells[3]).fontFamily).not.toBe(getComputedStyle(cells[4]).fontFamily);
	for (const node of [heads[0], cells[0]]) expect(style(node)).toEqual(['start', 'normal']);
	for (const node of [heads[5], cells[5]]) expect(style(node)).toEqual(['start', 'tabular-nums']);

	// The indicator of an end-aligned sort button goes before its label.
	const button = page.getByRole('button', { name: 'Count' }).element();
	const label = button.querySelector('.palta-table-sort-label')!;
	expect(rect(button.querySelector('[data-slot="icon"]')!).right).toBeLessThanOrEqual(
		rect(label).left
	);
});

test('two-line body rows are --palta-table-body-row-h tall, taller than comfortable rows, under a header of --palta-control-md', async () => {
	const { rerender } = await render(TableWidthHarness, { few: true, density: 'two-line' });
	const node = table('Jobs');
	const heights = () => [...node.rows].map((tr) => rect(tr).height);
	const twoLine = bodyRowHeight(node);

	expect(heights()).toEqual([px('var(--palta-control-md)', node), twoLine, twoLine, twoLine]);
	await rerender({ density: 'comfortable' });
	expect(rect(row('job-1')).height, 'a comfortable row').toBeLessThan(twoLine);
});

test('stickyHeader="viewport" bounds the container to the viewport less --palta-table-sticky-top, and the header sticks inside it', async () => {
	const { rerender } = await render(TableStickyHarness, {
		rows: 60,
		stickyHeader: 'viewport',
		stickyTop: '48px'
	});
	const node = table('Hosts');
	const view = viewportOf(node);
	const head = node.querySelector('th')!;

	expect([containerOf(node).dataset.stickyHeader, node.dataset.stickyHeader]).toEqual([
		'viewport',
		'viewport'
	]);
	near(rect(containerOf(node)).height, innerHeight - 48, 'bounded under the page header');
	view.scrollTop = 400;
	await expect.poll(() => rect(row('host-04')).bottom).toBeLessThan(rect(view).top);
	near(rect(head).top, rect(view).top, 'the header at the top');

	await rerender({ stickyTop: undefined });
	near(rect(containerOf(node)).height, innerHeight, 'bounded to the viewport');
});

/** The variant, the sticky flag and the sticky header fill of the table named `name`. */
function stickyLook(name: string) {
	const node = table(name);
	const head = node.querySelector('th')!;
	const style = getComputedStyle(head);
	return {
		variant: node.dataset.variant,
		sticky: node.getAttribute('data-sticky-header'),
		position: style.position,
		fill: style.backgroundColor
	};
}

test('with stickyHeader a variant="plain" table in a flat card sticks and takes its header fill from outside the card, on the canvas and inside a surface card', async () => {
	for (const outer of [false, true]) {
		const screen = await render(TableFlatHarness, { outer, variant: 'plain', stickyHeader: true });
		const what = outer ? 'in a surface card' : 'on the canvas';
		const look = stickyLook('Hosts');
		expect([look.sticky, look.position], what).toEqual(['', 'sticky']);
		expect(look.fill, what).toBe(stickyLook('Outside').fill);
		await screen.unmount();
	}
});

test('a variant="card" table in a flat card on the page stays a card', async () => {
	await render(TableFlatHarness, { variant: 'card' });
	expect(stickyLook('Hosts').variant).toBe('card');
});

test('without stickyHeader the header sticks where its fill is known: a card table, any table in a Dialog, a plain one in a flat card inside a surface card; a table in a flat card on the page does not', async () => {
	for (const [surface, variant, sticky] of [
		['canvas', undefined, true],
		['dialog', undefined, true],
		['dialog', 'card', true],
		['dialog', 'plain', true],
		['flat', undefined, false],
		['flat', 'plain', false],
		['flat-in-surface', 'plain', true]
	] as const) {
		const screen = await render(TableStickyHarness, { surface, variant });
		const what = `${variant ?? 'unset'} on ${surface}`;
		const node = page.getByRole('table', { name: 'Hosts' });
		await expect.element(node, { message: what }).toBeVisible();
		expect(node.element().getAttribute('data-sticky-header'), what).toBe(sticky ? '' : null);
		expect(getComputedStyle(node.element().querySelector('th')!).position, what).toBe(
			sticky ? 'sticky' : 'static'
		);
		await screen.unmount();
	}
});

test('a `stack` two-line table with groups, column types, a two-line cell, an open detail and a row menu has no axe violations in every theme, wide and stacked', async () => {
	await expectNoAxe(TableFullHarness, [{ width: '800px' }, { width: '390px' }], {
		prepare: () => {
			for (const slot of ['table-group-header', 'table-detail'])
				expect(document.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
			expect(document.querySelector('.palta-table-cell-lines')).not.toBeNull();
		}
	});
});
