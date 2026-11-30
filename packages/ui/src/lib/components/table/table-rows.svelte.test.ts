import { beforeAll, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import { near, rect } from '../style.test.utils.js';
import TableDetailHarness from './TableDetailHarness.test.svelte';
import TableGroupHarness from './TableGroupHarness.test.svelte';
import { hasInset, px, row, table, transparent, viewportOf } from './table.test.utils.js';

const focus = (node: Element) => (node as HTMLElement).focus();

/** Whether the body line under a row of a plain table is drawn: its first cell's `::before`. */
const lineUnder = (tr: HTMLTableRowElement) =>
	getComputedStyle(tr.cells[0], '::before').backgroundColor !== transparent;

/** The detail row a row renders after it, or null. */
function detailOf(tr: HTMLTableRowElement) {
	const next = tr.nextElementSibling;
	return next?.matches('[data-slot="table-detail"]') ? (next as HTMLTableRowElement) : null;
}

/** The element the page paints at the middle of `node`'s box. */
function hitAt(node: Element) {
	const box = rect(node);
	return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
}

/** The header cell of a group and its row. */
function groupHeader(id: string) {
	const cell = page.getByTestId(id).element().querySelector<HTMLTableCellElement>('th');
	if (!cell) throw new Error(`${id} renders no header cell`);
	return { cell, row: cell.parentElement as HTMLTableRowElement };
}

/** Scrolls the viewport so `node`'s top sits `offset` pixels under the viewport's top. */
async function scrollRowTo(view: HTMLElement, node: Element, offset: number) {
	view.scrollTop += rect(node).top - rect(view).top - offset;
	await frame();
}

// Wide enough for the 800px harnesses, so no point under test lands on the page's scrollbar.
beforeAll(async () => {
	await page.viewport(1200, 900);
});

test('a details button opens a detail row after its row and closes it, by press, Enter and Space; a closed row has no detail row', async () => {
	await render(TableDetailHarness, { reducedMotion: true });
	const button = page.getByRole('button', { name: 'Details of run-02' });
	const owner = row('run-02');

	expect(detailOf(owner)).toBeNull();
	expect(owner.nextElementSibling).toBe(row('run-03'));
	await expect.element(button).toHaveAttribute('aria-expanded', 'false');
	await expect.element(button).not.toHaveAttribute('aria-controls');

	await button.click();
	await expect.element(button).toHaveAttribute('aria-expanded', 'true');
	const detail = detailOf(owner);
	if (!detail) throw new Error('no detail row after the press');
	expect(detail.classList.contains('palta-table-detail')).toBe(true);
	expect(detail.dataset.state).toBe('open');
	expect(detail.cells).toHaveLength(1);
	const cell = detail.cells[0];
	expect(cell.colSpan).toBe(5);
	expect(cell.id).not.toBe('');
	await expect.element(button).toHaveAttribute('aria-controls', cell.id);
	const content = cell.querySelector('[data-slot="table-detail-content"]');
	expect(content?.textContent).toContain('Step 3 of 5: upload the artifacts of run-02.');
	await expect
		.element(page.getByText('Step 3 of 5: upload the artifacts of run-02.'))
		.toBeVisible();

	focus(button.element());
	await userEvent.keyboard('{Enter}');
	await expect.element(button).toHaveAttribute('aria-expanded', 'false');
	await expect.poll(() => detailOf(owner)).toBeNull();
	await expect.element(button).not.toHaveAttribute('aria-controls');
	await expect.element(button).toHaveAccessibleName('Details of run-02');

	await userEvent.keyboard(' ');
	await expect.element(button).toHaveAttribute('aria-expanded', 'true');
	expect(detailOf(owner)).not.toBeNull();
	await expect.element(button).toHaveAccessibleName('Details of run-02');
});

test('Table.Expand outside a row with a detail throws', async () => {
	await expect(async () => render(TableDetailHarness, { stray: true })).rejects.toThrow(
		'`Table.Expand` must be inside a `Table.Row` with a `detail`'
	);
});

test('two details open at once, and a detail with wide content leaves the columns as they were and fills the table width', async () => {
	await render(TableDetailHarness, { reducedMotion: true, wide: true, expanded: ['run-02'] });
	const node = table('Runs');
	const widths = () => [...node.tHead!.rows[0].cells].map((cell) => rect(cell).width);
	const before = widths();

	await page.getByRole('button', { name: 'Details of run-03' }).click();
	await expect.element(page.getByTestId('wide-line')).toBeVisible();
	expect(detailOf(row('run-02')), 'the first stays open').not.toBeNull();
	expect(detailOf(row('run-03'))).not.toBeNull();
	widths().forEach((width, index) => near(width, before[index], `column ${index + 1}`));
	const content = detailOf(row('run-03'))!.querySelector('[data-slot="table-detail-content"]')!;
	near(rect(content).width, rect(node).width, 'the detail fills the table');
});

test('expanded is bindable both ways, onExpandedChange reports only the changes the button makes, and a getter and setter can refuse one', async () => {
	const onExpandedChange = vi.fn();
	const { rerender } = await render(TableDetailHarness, { reducedMotion: true, onExpandedChange });
	const button = page.getByRole('button', { name: 'Details of run-01' });
	const state = page.getByTestId('first');

	await button.click();
	await expect.element(state).toHaveTextContent('Open');
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(true);
	await rerender({ first: false });
	await expect.element(button).toHaveAttribute('aria-expanded', 'false');
	await expect.poll(() => detailOf(row('run-01'))).toBeNull();
	await rerender({ first: true });
	await expect.element(button).toHaveAttribute('aria-expanded', 'true');
	expect(onExpandedChange).toHaveBeenCalledOnce();

	await rerender({ first: false, refuse: true });
	await page.getByRole('button', { name: 'Details of run-01' }).click();
	await expect
		.element(page.getByRole('button', { name: 'Details of run-01' }))
		.toHaveAttribute('aria-expanded', 'false');
	expect(detailOf(row('run-01'))).toBeNull();
	await expect.element(state).toHaveTextContent('Closed');
});

test('a detail open on the first render, or opened under reduced motion, shows at its full height from the first frame', async () => {
	onTestFinished(async () => {
		await commands.emulateReducedMotion(false);
	});
	const screen = await render(TableDetailHarness, { panel: '10s', expanded: ['run-02'] });
	const first = detailOf(row('run-02'))!;
	const full = rect(first).height;
	expect(full).toBeGreaterThan(40);
	await frame();
	expect(rect(first).height, 'in the first frame').toBe(full);
	expect(first.querySelector('[data-animating]'), 'no animation').toBeNull();
	await screen.unmount();

	await commands.emulateReducedMotion(true);
	await render(TableDetailHarness, { panel: '10s' });
	await page.getByRole('button', { name: 'Details of run-02' }).click();
	const opened = detailOf(row('run-02'))!;
	expect(rect(opened).height, 'as the press renders it').toBe(full);
	await frame();
	expect(rect(opened).height, 'in the first frame').toBe(full);
});

test('with rows 2 and 3 selected they are one tile while row 2 is closed; with its detail open, row 2 draws its bottom and row 3 its top', async () => {
	await render(TableDetailHarness, { reducedMotion: true, selected: ['run-02', 'run-03'] });
	const [second, third] = [row('run-02').cells[0], row('run-03').cells[0]];
	// A tile's bottom edge is an inset 0 -1px shadow, its top edge 0 1px.
	const edges = () => [hasInset(second, '0px -1px'), hasInset(third, '0px 1px')];

	expect(edges(), 'one tile').toEqual([false, false]);
	await page.getByRole('button', { name: 'Details of run-02' }).click();
	await expect.poll(() => detailOf(row('run-02'))).not.toBeNull();
	expect(edges(), 'two tiles').toEqual([true, true]);
	expect(getComputedStyle(second).borderEndStartRadius).toBe('6px');
	expect(getComputedStyle(row('run-03').cells[0]).borderStartStartRadius).toBe('6px');
});

test('plain, the row before an open detail draws no line under itself, and a last row with a closed detail draws none either', async () => {
	await render(TableDetailHarness, { reducedMotion: true, variant: 'plain' });
	// A hovered row drops the lines along it, so the pointer rests on the header.
	await userEvent.hover(page.getByRole('columnheader', { name: 'Run' }));

	expect(lineUnder(row('run-01')), 'a row before another row').toBe(true);
	expect(lineUnder(row('run-04')), 'the last row, its detail closed').toBe(false);
	// From the keyboard, so no hovered row drops the lines along it.
	focus(page.getByRole('button', { name: 'Details of run-02' }).element());
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => detailOf(row('run-02'))).not.toBeNull();
	expect(lineUnder(row('run-02')), 'the row before an open detail').toBe(false);
	expect(lineUnder(row('run-03'))).toBe(true);
});

test('groups: one body each, headed by a rowgroup header across every column with its label and count', async () => {
	const { rerender } = await render(TableGroupHarness);
	const node = table('Events');
	const check = async (stacked: boolean) => {
		expect(node.tBodies, 'a body per group').toHaveLength(2);
		for (const id of ['group-1', 'group-2']) {
			const body = page.getByTestId(id).element() as HTMLTableSectionElement;
			const { cell, row: header } = groupHeader(id);
			expect(body.tagName).toBe('TBODY');
			expect(body.dataset.slot).toBe('table-group');
			expect(body.rows[0]).toBe(header);
			expect(header.dataset.slot).toBe('table-group-header');
			expect([cell.getAttribute('scope'), cell.getAttribute('role'), cell.colSpan]).toEqual([
				'rowgroup',
				'rowheader',
				5
			]);
			near(rect(cell).width, rect(header).width, `${id} header across the row`);
			if (stacked) expect(header.getAttribute('role')).toBe('row');
		}
		await expect.element(page.getByRole('rowheader', { name: /Day 1/ })).toBeVisible();
		await expect.element(page.getByText('4 events').first()).toBeVisible();
	};

	await check(false);
	await rerender({ stack: true, width: '390px' });
	await check(true);
});

test('stacked, a group header sticks at the top of the viewport under a hidden header row, and under the header row where it shows', async () => {
	for (const plainHeader of [true, false]) {
		const screen = await render(TableGroupHarness, {
			sizes: [8, 8],
			bounded: true,
			stack: true,
			width: '390px',
			plainHeader
		});
		const node = table('Events');
		const view = viewportOf(node);
		const head = node.tHead!;
		const offset = plainHeader ? 0 : px('var(--palta-control-md)', head);
		const what = plainHeader ? 'no control in the header' : 'controls in the header';
		const { row: header } = groupHeader('group-1');

		near(rect(header).top, rect(view).top + offset, `${what}: the header at rest`);
		expect(rect(header).bottom, `${what}: above the first item`).toBeLessThanOrEqual(
			rect(row('ev-1-1')).top + 0.5
		);
		await scrollRowTo(view, row('ev-1-4'), offset);
		near(rect(header).top, rect(view).top + offset, `${what}: the header stuck`);
		await screen.unmount();
	}
});

test('with two groups, the second group header sticks at --palta-control-md over the first, under the table header; stacked, a header leaves with its group under the table header', async () => {
	const { rerender } = await render(TableGroupHarness, { sizes: [8, 8], bounded: true });
	const node = table('Events');
	const head = node.tHead!.rows[0];
	const offset = px('var(--palta-control-md)', head);
	let view = viewportOf(node);

	await scrollRowTo(view, row('ev-2-4'), offset);
	const second = groupHeader('group-2').cell;
	near(rect(second).top, rect(view).top + offset, 'the second header at the offset');
	const hit = hitAt(second);
	expect(hit && second.contains(hit), 'the second header covers the first').toBe(true);
	// The header's cells stick; its row stays where it was laid out.
	const top = hitAt(head.cells[1]);
	expect(top && head.contains(top), 'the table header stays on top').toBe(true);

	await rerender({ stack: true, width: '390px' });
	view = viewportOf(table('Events'));
	// The first group's last item ends under the table header, and pushes its group header there.
	const last = row('ev-1-8');
	await scrollRowTo(view, last, offset * 1.25 - rect(last).height);
	const first = groupHeader('group-1').row;
	near(rect(first).bottom, rect(last).bottom, 'the first header leaves with its last item');
	expect(rect(first).top, 'under the table header').toBeLessThan(rect(view).top + offset / 2);
	const thead = table('Events').tHead!;
	const hidden = hitAt(thead);
	expect(hidden && thead.contains(hidden), 'the table header covers it').toBe(true);
});

test('a selected last row of an earlier group keeps the footer line of a plain table, as a selected last row of the last group does not', async () => {
	await render(TableGroupHarness, { variant: 'plain', footer: true, selected: ['ev-1-4'] });
	// A hovered last row drops the footer line, so the pointer rests on the header.
	await userEvent.hover(page.getByRole('columnheader', { name: 'Event' }));
	const foot = () => getComputedStyle(page.getByTestId('footer-host').element()).borderTopColor;

	expect(foot(), 'the first group ends in a selected row').not.toBe(transparent);
	await page.getByRole('checkbox', { name: 'Select ev-2-4' }).click();
	// The click leaves the pointer on the last row, whose hover also drops the line.
	await userEvent.hover(page.getByRole('columnheader', { name: 'Event' }));
	expect(foot(), 'the last group ends in a selected row').toBe(transparent);
});
