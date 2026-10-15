import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import Prose from './Prose.svelte';
import ProseHarness from './ProseHarness.test.svelte';
import ProseStreamHarness from './ProseStreamHarness.test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const elements = (id: string) => page.getByTestId(id).elements() as HTMLElement[];
const token = (name: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Waits until the observers have seen the last change and acted on it. */
const settle = async () => {
	await frame();
	await frame();
};

/**
 * Makes `chunks` changes, one per frame, as the chunks of a streamed answer arrive, then waits
 * for the observers to act on the last one.
 */
async function stream(chunks: number, change: (index: number) => void) {
	for (let index = 0; index < chunks; index++) {
		change(index);
		await frame();
	}
	await settle();
}

/** Adds a chunk of text to a paragraph: a new text node, or more text in its last one. */
const grow = (paragraph: HTMLElement, index: number) => {
	if (index % 2 === 0) paragraph.append(' and on');
	else (paragraph.lastChild as Text).data += ' and on';
};

const codeBlockPres = () =>
	['long-code-block', 'short-code-block']
		.flatMap(elements)
		.map((block) => block.querySelector('[data-slot="code-block-pre"]') as HTMLElement);

const overflows = (el: Element) =>
	el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight;

/** Its overflow and tabindex, as `fits, tabindex null`. */
const state = (el: Element) =>
	`${overflows(el) ? 'overflows' : 'fits'}, tabindex ${el.getAttribute('tabindex')}`;

/**
 * Counts, per element, the reads of its scroll and client sizes and of its box. `reset` sets
 * every count to zero.
 */
function countMeasurements() {
	const counts = new Map<Element, number>();
	const count = (el: Element) => counts.set(el, (counts.get(el) ?? 0) + 1);
	const restore: (() => void)[] = [];
	for (const name of [
		'scrollWidth',
		'scrollHeight',
		'clientWidth',
		'clientHeight',
		'getBoundingClientRect',
		'getClientRects'
	] as const) {
		const original = Object.getOwnPropertyDescriptor(Element.prototype, name);
		if (!original) throw new Error(`Element.prototype has no ${name}`);
		const counted: PropertyDescriptor = original.get
			? {
					get(this: Element) {
						count(this);
						return original.get?.call(this);
					}
				}
			: {
					value(this: Element, ...args: unknown[]) {
						count(this);
						return (original.value as (...args: unknown[]) => unknown).apply(this, args);
					}
				};
		Object.defineProperty(Element.prototype, name, { ...original, ...counted });
		restore.push(() => Object.defineProperty(Element.prototype, name, original));
	}
	onTestFinished(() => {
		for (const undo of restore) undo();
	});
	return {
		of: (els: Element[]) => els.reduce((sum, el) => sum + (counts.get(el) ?? 0), 0),
		reset: () => counts.clear()
	};
}

test('renders its children in a div with the prose class', async () => {
	await render(Prose, {
		class: 'extra',
		children: createRawSnippet(() => ({ render: () => '<p>Body</p>' }))
	});
	const root = page.getByText('Body').element().parentElement;

	expect(root?.tagName).toBe('DIV');
	expect([...(root?.classList ?? [])]).toEqual(['palta-prose', 'extra']);
	expect(root?.dataset.slot).toBe('prose');
	expect(root?.dataset.size).toBe('default');
});

test('size sets the body text and the heading steps', async () => {
	const { rerender } = await render(ProseHarness);
	const style = (selector: string) =>
		getComputedStyle(element('prose').querySelector(selector) as Element);

	expect(style('p').fontSize).toBe(token('--palta-text-body'));
	expect(style('p').lineHeight).toBe(token('--palta-leading-body'));
	expect(style('h1').fontSize).toBe(token('--palta-text-title'));
	expect(style('h2').fontSize).toBe(token('--palta-text-heading'));

	await rerender({ size: 'small' });
	expect(element('prose').dataset.size).toBe('small');
	expect(style('p').fontSize).toBe(token('--palta-text-small'));
	expect(style('p').lineHeight).toBe(token('--palta-leading-small'));
	expect(style('h1').fontSize).toBe(token('--palta-text-heading'));
	expect(style('h2').fontSize).toBe(token('--palta-text-body'));
});

test('a long URL breaks instead of widening the column', async () => {
	await render(ProseHarness);
	const prose = element('prose');
	const link = element('long-url');

	expect(prose.scrollWidth).toBe(prose.clientWidth);
	expect(link.getBoundingClientRect().right).toBeLessThanOrEqual(
		prose.getBoundingClientRect().right + 0.5
	);
	expect(link.getClientRects().length).toBeGreaterThan(1);
});

test('a wide table scrolls inside its own box', async () => {
	await render(ProseHarness);
	const prose = element('prose');
	const table = element('table');

	expect(prose.scrollWidth).toBe(prose.clientWidth);
	expect(table.clientWidth).toBeLessThanOrEqual(prose.clientWidth);
	expect(table.scrollWidth).toBeGreaterThan(table.clientWidth);
	expect(getComputedStyle(table).overflowX).toBe('auto');
	expect(getComputedStyle(table.querySelector('td') as Element).fontVariantNumeric).toBe(
		'tabular-nums'
	);
	expect(getComputedStyle(table.querySelectorAll('th')[2]).textAlign).toMatch(/right$/);
});

test('a squeezed table keeps short values and headers on one line', async () => {
	await render(ProseHarness);
	const table = element('table');
	const lines = (cell: Element) => {
		const range = document.createRange();
		range.selectNodeContents(cell);
		return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
	};

	expect(table.scrollWidth).toBeGreaterThan(table.clientWidth);
	for (const cell of table.querySelectorAll('th')) expect(lines(cell)).toBe(1);
	expect(lines(page.getByText('12.4 s', { exact: true }).element())).toBe(1);
	expect(lines(page.getByText('118.0 s', { exact: true }).element())).toBe(1);
});

test('a table or bare pre is a tab stop only while it overflows', async () => {
	const { rerender } = await render(ProseHarness);
	const table = element('table');
	const pre = element('bare-pre');

	await expect.poll(() => table.getAttribute('tabindex')).toBe('0');
	expect(pre.hasAttribute('tabindex')).toBe(false);

	await rerender({ width: 240 });
	await expect.poll(() => pre.getAttribute('tabindex')).toBe('0');

	await rerender({ width: 1400 });
	await expect.poll(() => table.hasAttribute('tabindex')).toBe(false);
	expect(pre.hasAttribute('tabindex')).toBe(false);
});

test('a table and a bare pre that overflow at mount are tab stops', async () => {
	await render(ProseHarness, { width: 200 });

	await expect.poll(() => element('table').getAttribute('tabindex')).toBe('0');
	await expect.poll(() => element('bare-pre').getAttribute('tabindex')).toBe('0');
});

test('a table that streams wider than the column is a tab stop only while it overflows', async () => {
	await render(ProseStreamHarness);
	const table = document.createElement('table');
	table.innerHTML = '<tbody><tr><td>Column 1</td></tr></tbody>';
	element('prose').append(table);
	const row = table.querySelector('tr') as HTMLTableRowElement;
	await settle();
	const seen = [state(table)];

	// Cells arrive one at a time, then the renderer takes them back down to one.
	for (let cells = 1; cells < 10; cells++) {
		row.insertCell().append(`Column ${cells + 1}`);
		await settle();
		seen.push(state(table));
	}
	for (let cells = 10; cells > 1; cells--) {
		row.deleteCell(-1);
		await settle();
		seen.push(state(table));
	}

	expect(seen[0]).toBe('fits, tabindex null');
	expect(seen[9]).toBe('overflows, tabindex 0');
	expect(seen.at(-1)).toBe('fits, tabindex null');
	for (const each of seen) expect(each).toMatch(/^(fits, tabindex null|overflows, tabindex 0)$/);
});

test('a bare pre whose line streams past the column is a tab stop only while it overflows', async () => {
	await render(ProseStreamHarness);
	const pre = document.createElement('pre');
	const text = document.createTextNode('curl');
	pre.append(document.createElement('code'));
	pre.firstChild?.appendChild(text);
	element('prose').append(pre);
	await settle();
	const seen = [state(pre)];

	// The line grows a chunk at a time, then the renderer takes it back to its first word.
	await stream(40, () => (text.data += ' --flag'));
	seen.push(state(pre));
	text.data = 'curl';
	await settle();
	seen.push(state(pre));

	expect(seen).toEqual(['fits, tabindex null', 'overflows, tabindex 0', 'fits, tabindex null']);
});

test('a table is a tab stop while a pre in one of its cells streams past the column', async () => {
	await render(ProseStreamHarness);
	const table = document.createElement('table');
	table.innerHTML = '<tbody><tr><td><pre><code>curl</code></pre></td></tr></tbody>';
	element('prose').append(table);
	const text = table.querySelector('code')?.firstChild as Text;
	await settle();
	const seen = [state(table)];

	// The cell widens with the line, so the table overflows the column.
	await stream(40, () => (text.data += ' --flag'));
	seen.push(state(table));
	text.data = 'curl';
	await settle();
	seen.push(state(table));

	expect(seen).toEqual(['fits, tabindex null', 'overflows, tabindex 0', 'fits, tabindex null']);
});

test('blocks that do not change keep their tab stops while text streams after them', async () => {
	await render(ProseStreamHarness, { sections: 2 });
	const last = element('last');
	const blocks = [
		...elements('wide-table'),
		...elements('narrow-table'),
		...elements('long-pre'),
		...elements('short-pre'),
		...codeBlockPres()
	];
	for (const block of [...elements('wide-table'), ...elements('long-pre')]) {
		await expect.poll(() => block.getAttribute('tabindex')).toBe('0');
	}
	const changes: string[] = [];
	const watch = new MutationObserver((records) => {
		for (const record of records) changes.push(String(record.oldValue));
	});
	for (const block of blocks) {
		watch.observe(block, { attributes: true, attributeOldValue: true });
	}
	onTestFinished(() => watch.disconnect());

	await stream(30, (index) => grow(last, index));

	expect(changes).toEqual([]);
});

test(
	'text streaming into the last paragraph measures none of the tables, pres and CodeBlocks before it',
	{ timeout: 30_000 },
	async () => {
		const measurements = countMeasurements();
		await render(ProseStreamHarness, { sections: 8 });
		const blocks = ['wide-table', 'narrow-table', 'long-pre', 'short-pre'].flatMap(elements);
		const pres = codeBlockPres();
		await document.fonts.ready;
		await settle();
		for (const block of [...blocks, ...pres]) expect(measurements.of([block])).toBeGreaterThan(0);
		measurements.reset();

		const last = element('last');
		await stream(200, (index) => grow(last, index));

		expect(measurements.of(blocks)).toBe(0);
		expect(measurements.of(pres)).toBe(0);
	}
);

test('images are capped at the column width', async () => {
	await render(ProseHarness);
	const image = element('image') as HTMLImageElement;

	await expect.poll(() => image.complete && image.naturalWidth).toBe(1600);
	expect(image.getBoundingClientRect().width).toBe(element('prose').clientWidth);
	expect(image.getBoundingClientRect().height).toBe(element('prose').clientWidth / 4);
});

test('links are underlined and take a focus ring', async () => {
	await render(ProseHarness);
	const link = page.getByRole('link', { name: 'release runbook' });
	const style = getComputedStyle(link.element());

	expect(style.textDecorationLine).toBe('underline');
	expect(getComputedStyle(element('prose').querySelector('p') as Element).textDecorationLine).toBe(
		'none'
	);

	await page.getByRole('heading', { name: 'Release status' }).click();
	await userEvent.tab();
	await expect.element(link).toHaveFocus();
	expect(style.outlineStyle).toBe('solid');
	expect(parseFloat(style.outlineWidth)).toBeGreaterThan(0);
});

test('a bare pre takes the surface and type of a CodeBlock, which keeps its own styles', async () => {
	await render(ProseHarness);
	const bare = element('bare-pre');
	const block = element('prose').querySelector('[data-slot="code-block"]') as HTMLElement;
	const blockPre = block.querySelector('[data-slot="code-block-pre"]') as HTMLElement;
	const bareStyle = getComputedStyle(bare);
	const blockStyle = getComputedStyle(blockPre);

	expect(bareStyle.backgroundColor).toBe(getComputedStyle(block).backgroundColor);
	expect(bareStyle.borderTopLeftRadius).toBe(getComputedStyle(block).borderTopLeftRadius);
	for (const property of ['fontFamily', 'fontSize', 'lineHeight', 'color', 'padding'] as const) {
		expect(bareStyle[property]).toBe(blockStyle[property]);
	}
	expect(getComputedStyle(bare.querySelector('code') as Element).padding).toBe('0px');
	expect(getComputedStyle(blockPre.querySelector('code') as Element).padding).toBe('0px');
});

test('inline code is a chip in the mono font', async () => {
	await render(ProseHarness);
	const code = page.getByText('bun run build', { exact: true }).element();
	const style = getComputedStyle(code);

	expect(style.fontFamily).toBe(getComputedStyle(element('bare-pre')).fontFamily);
	expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
});

test('has no axe violations in both themes and sizes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const size of ['default', 'small'] as const) {
			const { container, unmount } = await render(ProseHarness, { theme, size });
			await expect.poll(() => element('table').getAttribute('tabindex')).toBe('0');
			const results = await axe.run(container);
			expect(results.violations).toEqual([]);
			// Axe cannot read the contrast of cells scrolled out of the visible part of the table.
			const unread = results.incomplete
				.filter((rule) => rule.id === 'color-contrast')
				.flatMap((rule) => rule.nodes)
				.filter(
					(node) => !element('table').contains(document.querySelector(String(node.target[0])))
				);
			expect(unread).toEqual([]);
			await unmount();
		}
	}
});
