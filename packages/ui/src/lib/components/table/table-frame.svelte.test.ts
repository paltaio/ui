import type { ComponentProps } from 'svelte';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { hoverStart, tab } from '../shared.test.utils.js';
import { contentBox, near, rect } from '../style.test.utils.js';
import TableFramedHarness, { type FramedParent } from './TableFramedHarness.test.svelte';
import TableInsetHarness from './TableInsetHarness.test.svelte';
import TableReachHarness from './TableReachHarness.test.svelte';
import {
	containerOf,
	px,
	row,
	table,
	textStart,
	transparent,
	viewportOf
} from './table.test.utils.js';

afterEach(hoverStart);

/** Fails unless the focus ring of `node`, its box grown by the ring's reach, lies inside `view`. */
function expectRingInside(node: Element, view: Element, what: string) {
	const reach = px('var(--palta-focus-width)', node) + px('var(--palta-focus-offset)', node);
	const box = rect(node);
	const inner = rect(view);
	expect(box.left - reach, `${what}: start`).toBeGreaterThanOrEqual(inner.left - 0.5);
	expect(box.top - reach, `${what}: top`).toBeGreaterThanOrEqual(inner.top - 0.5);
	expect(box.right + reach, `${what}: end`).toBeLessThanOrEqual(inner.right + 0.5);
	expect(box.bottom + reach, `${what}: bottom`).toBeLessThanOrEqual(inner.bottom + 0.5);
}

/**
 * The nearest ancestor of `node` that lays out as a block. An inline parent's box is its line
 * fragments in some engines and grows with a block inside it in others.
 */
function blockAround(node: Element) {
	let el = node.parentElement;
	while (el && ['inline', 'contents'].includes(getComputedStyle(el).display)) el = el.parentElement;
	if (!el) throw new Error('no block around the node');
	return el;
}

/** Renders the framed harness and waits for the inner table, opening a HoverCard first. */
async function renderInner(
	parent: FramedParent,
	props: Omit<ComponentProps<typeof TableFramedHarness>, 'parent'> = {}
) {
	const screen = await render(TableFramedHarness, { parent, ...props });
	if (parent === 'hover-card') await page.getByRole('button', { name: 'hosts' }).click();
	await expect.element(page.getByRole('table', { name: 'Inner' })).toBeVisible();
	return screen;
}

test('a plain table starts its caption, header and cell text on the content edge of its box, its cells 12px before it', async () => {
	await render(TableInsetHarness, { variant: 'plain', caption: true });
	const node = table('Hosts');
	const edge = contentBox(page.getByTestId('box').element()).left;
	const first = row('host-01').cells[0];

	near(textStart(node.caption!), edge, 'caption', 0.5);
	near(textStart(node.tHead!.rows[0].cells[0]), edge, 'head', 0.5);
	near(textStart(first), edge, 'cell', 0.5);
	near(rect(first).left, edge - 12, 'cell box', 0.5);
});

test('a plain table in a surface Card starts its text on the card title, its first cell 4px inside the card, in a none section and in an md section', async () => {
	for (const parent of ['card-none', 'card-md'] as const) {
		const screen = await render(TableInsetHarness, { parent, variant: 'plain' });
		const card = rect(page.getByTestId('card').element());
		const title = textStart(page.getByRole('heading', { name: 'Hosts' }).element());
		const first = row('host-01').cells[0];

		near(textStart(first), title, `${parent}: text on the title`, 0.5);
		near(rect(first).left - card.left, 4, `${parent}: first cell inside the card`, 0.5);
		await screen.unmount();
	}
});

test("a plain table in a flat Card's list section starts its text on the card title, its first cell 12px before it", async () => {
	await render(TableInsetHarness, { parent: 'flat-list', variant: 'plain' });
	const title = textStart(page.getByRole('heading', { name: 'Hosts' }).element());
	const first = row('host-01').cells[0];

	near(textStart(first), title, 'text on the title', 0.5);
	near(rect(first).left, title - 12, 'first cell', 0.5);
});

test("a table nested in a cell of a plain table in a surface Card's none section starts its text on that cell's content edge", async () => {
	await render(TableInsetHarness, { parent: 'nested', variant: 'plain' });
	const cell = page.getByTestId('outer-cell').element();
	const inner = table('Inner');

	near(textStart(inner.tBodies[0].rows[0].cells[0]), contentBox(cell).left, 'inner text', 0.5);
});

test.for([
	'dialog',
	'popover',
	'hover-card',
	'card',
	'cell',
	'tool-call',
	'question',
	'callout',
	'bubble'
] as const)(
	'a variant="card" table inside a %s is plain, with no fill and no edge',
	async (parent) => {
		await renderInner(parent, { variant: 'card' });
		const node = table('Inner');
		const container = containerOf(node);
		const style = getComputedStyle(container);

		expect([container.dataset.variant, node.dataset.variant]).toEqual(['plain', 'plain']);
		expect(style.backgroundColor).toBe(transparent);
		expect(style.boxShadow).toBe('none');
	}
);

test('a CodeBlock in a plain table inside a surface Card is framed and draws no ring', async () => {
	await renderInner('card', { variant: 'plain', code: true });
	const block = table('Inner').querySelector<HTMLElement>('[data-slot="code-block"]')!;

	expect(block.hasAttribute('data-framed')).toBe(true);
	expect(getComputedStyle(block).boxShadow).toBe('none');
});

test("a table without a variant inside a HoverCard sticks by default, its header cells in the card's own fill", async () => {
	await renderInner('hover-card');
	const node = table('Inner');
	const panel = node.closest('.palta-hover-card-content')!;
	const head = node.querySelector('th')!;

	expect(node.getAttribute('data-sticky-header')).toBe('');
	expect(getComputedStyle(head).position).toBe('sticky');
	expect(getComputedStyle(head).backgroundColor).toBe(getComputedStyle(panel).backgroundColor);
});

test.for(['tool-call', 'question', 'bubble', 'hover-card', 'callout', 'card-list'] as const)(
	'a plain table inside a %s fills the content box around it',
	async (parent) => {
		await renderInner(parent, { variant: 'plain' });
		const container = containerOf(table('Inner'));
		const box = contentBox(blockAround(container));

		near(rect(container).left, box.left, 'start', 0.5);
		near(rect(container).right, box.right, 'end', 0.5);
	}
);

test('a keyboard-focused button at the end of a plain caption keeps its whole ring inside the scroll viewport', async () => {
	await render(TableInsetHarness, { variant: 'plain', caption: true });
	const button = page.getByRole('button', { name: 'Filter' });
	await tab(button);

	expectRingInside(button.element(), viewportOf(table('Hosts')), 'caption button');
});

test("a keyboard-focused button in the last row of a compact table keeps its whole ring inside the scroll viewport, plain and card, and in the first row of a plain table with no header; the card's last tile sits as far from its bottom as from its side", async () => {
	for (const [variant, header, button] of [
		['plain', true, 'last'],
		['card', true, 'last'],
		['plain', false, 'first']
	] as const) {
		const what = `${variant}, ${header ? 'with a header' : 'body only'}`;
		const screen = await render(TableInsetHarness, {
			variant,
			header,
			button,
			density: 'compact'
		});
		const target = page.getByRole('button', {
			name: button === 'last' ? 'Open host-03' : 'Open host-01'
		});
		await tab(target);
		expectRingInside(target.element(), viewportOf(table('Hosts')), what);

		if (variant === 'card') {
			const card = rect(containerOf(table('Hosts')));
			const tile = rect(row('host-03').cells[0]);
			near(card.bottom - tile.bottom, tile.left - card.left, `${what}: bottom and side`, 0.5);
		}
		await screen.unmount();
	}
});

test("a compact plain table that ends a surface Card's md section ends its last row 4px above the card's bottom, with its scroll viewport 2px below the row", async () => {
	await render(TableInsetHarness, { parent: 'card-md', variant: 'plain', density: 'compact' });
	const card = rect(page.getByTestId('card').element());
	const tile = rect(row('host-03'));

	near(card.bottom - tile.bottom, 4, 'row to card bottom', 0.5);
	near(rect(viewportOf(table('Hosts'))).bottom - tile.bottom, 2, 'row to viewport bottom', 0.5);
});

test("a plain table inside the last child of a surface Card's md section, or one with a footer that ends it, keeps no block-end margin", async () => {
	const rows = {
		'table ending a wrapper that ends the section': 'wrapper',
		'table ending a column followed by a paragraph': 'column',
		'table with a footer that ends the section': 'footer'
	} as const;
	const margins: Record<string, string> = {};
	for (const [name, end] of Object.entries(rows)) {
		const screen = await render(TableReachHarness, { end });
		margins[name] = getComputedStyle(containerOf(table('Hosts'))).marginBlockEnd;
		await screen.unmount();
	}

	expect(margins).toEqual(Object.fromEntries(Object.keys(rows).map((name) => [name, '0px'])));
});

test('a plain table in a cell of a plain table that reaches past its parent keeps no block-end margin', async () => {
	await render(TableReachHarness, { end: 'nested' });

	expect(getComputedStyle(containerOf(table('Outer'))).marginBlockEnd, 'outer').not.toBe('0px');
	expect(getComputedStyle(containerOf(table('Hosts'))).marginBlockEnd, 'inner').toBe('0px');
});

test('a compact plain table outside a Card keeps no block-end margin', async () => {
	await render(TableInsetHarness, { variant: 'plain', density: 'compact' });

	expect(getComputedStyle(containerOf(table('Hosts'))).marginBlockEnd).toBe('0px');
});

test("a stack table that is not stacked and ends a surface Card's md section ends its last row 4px above the card's bottom", async () => {
	await render(TableReachHarness, { end: 'stack' });
	const node = table('Hosts');
	const card = rect(page.getByTestId('card').element());

	expect(getComputedStyle(node).display, 'not stacked').toBe('table');
	near(card.bottom - rect(row('host-03')).bottom, 4, 'row to card bottom', 0.5);
});
