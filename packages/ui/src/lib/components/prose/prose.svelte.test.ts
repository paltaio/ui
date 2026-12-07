import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import {
	forcedColors,
	line,
	near,
	outline,
	rect,
	resolve,
	wrapsPretty
} from '../style.test.utils.js';
import Prose from './Prose.svelte';
import ProseDocumentHarness from './ProseDocumentHarness.test.svelte';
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
	await stream(12, () => (text.data += ' --flag'));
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
	await stream(12, () => (text.data += ' --flag'));
	seen.push(state(table));
	text.data = 'curl';
	await settle();
	seen.push(state(table));

	expect(seen).toEqual(['fits, tabindex null', 'overflows, tabindex 0', 'fits, tabindex null']);
});

test('text streaming into the last paragraph measures none of the tables, pres and CodeBlocks before it', async () => {
	const measurements = countMeasurements();
	await render(ProseStreamHarness, { sections: 2 });
	const blocks = ['wide-table', 'narrow-table', 'long-pre', 'short-pre'].flatMap(elements);
	const pres = codeBlockPres();
	await document.fonts.ready;
	await settle();
	for (const block of [...blocks, ...pres]) expect(measurements.of([block])).toBeGreaterThan(0);
	measurements.reset();

	const last = element('last');
	await stream(30, (index) => grow(last, index));

	expect(measurements.of(blocks)).toBe(0);
	expect(measurements.of(pres)).toBe(0);
});

test('images are capped at the column width', async () => {
	await render(ProseHarness);
	const image = element('image') as HTMLImageElement;

	await expect.poll(() => image.complete && image.naturalWidth).toBe(1600);
	expect(image.getBoundingClientRect().width).toBe(element('prose').clientWidth);
	expect(image.getBoundingClientRect().height).toBe(element('prose').clientWidth / 4);
});

test('links are underlined, and the paragraph around them is not', async () => {
	await render(ProseHarness);
	const link = page.getByRole('link', { name: 'release runbook' });

	expect(getComputedStyle(link.element()).textDecorationLine).toBe('underline');
	expect(getComputedStyle(element('prose').querySelector('p') as Element).textDecorationLine).toBe(
		'none'
	);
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

test('has no axe violations in every theme and size', async () => {
	for (const theme of modifiers.theme.contexts) {
		for (const size of ['default', 'small', 'document'] as const) {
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

test('in forced colors inline code has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(ProseHarness);
	const code = element('prose').querySelector(':not(pre) > code') as HTMLElement;

	expect(outline(code)).toEqual(line(system('CanvasText')));
});

test('in forced colors a rule is a CanvasText line', async (context) => {
	const system = await forcedColors(context);
	await render(ProseHarness);
	const rule = element('prose').querySelector('hr') as HTMLElement;

	expect(getComputedStyle(rule).backgroundColor).toBe(system('CanvasText'));
});

test('in forced colors a bare pre has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(ProseHarness);

	expect(outline(element('bare-pre'))).toEqual(line(system('CanvasText')));
});

/** An element of the rendered document. */
const part = (selector: string) => element('prose').querySelector(selector) as HTMLElement;

/** Font size and line height, as `16px/26px`. */
const type = (selector: string) => {
	const style = getComputedStyle(part(selector));
	return `${style.fontSize}/${style.lineHeight}`;
};

/** The space between the bottom of one element and the top of the next one. */
const gap = (above: string, below: string) => rect(part(below)).top - rect(part(above)).bottom;

test('a document with an h2 sizes h2, h3 and h4 as three tiers below the h1', async () => {
	await render(ProseDocumentHarness, {
		html: '<h1>Title</h1><p>Text</p><h2>Two</h2><p>Text</p><h3>Three</h3><p>Text</p><h4>Four</h4><p>Text</p><h5>Five</h5><p>Text</p><h6>Six</h6><p>Text</p>'
	});

	expect(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(type)).toEqual([
		'28px/34px',
		'24px/30px',
		'20px/26px',
		'18px/24px',
		'16px/26px',
		'16px/26px'
	]);
	expect(getComputedStyle(part('h5')).fontWeight).toBe('600');
	expect(getComputedStyle(part('h6')).color).toBe(
		resolve('var(--palta-color-content-secondary)', part('h6'))
	);
});

test('a document without an h2 sizes h3, h4 and h5 as the three tiers', async () => {
	await render(ProseDocumentHarness, {
		html: '<h3>Three</h3><p>Text</p><h4>Four</h4><p>Text</p><h5>Five</h5><p>Text</p><h6>Six</h6><p>Text</p>'
	});

	expect(['h3', 'h4', 'h5', 'h6'].map((tag) => getComputedStyle(part(tag)).fontSize)).toEqual([
		'24px',
		'20px',
		'18px',
		'16px'
	]);
});

test('an h2 inside a blockquote keeps h3 at the second tier', async () => {
	await render(ProseDocumentHarness, {
		html: '<h3>Three</h3><p>Text</p><h4>Four</h4><p>Text</p><blockquote><h2>Quoted</h2></blockquote>'
	});

	expect(getComputedStyle(part('h3')).fontSize).toBe('20px');
});

test('an h2 outside the document keeps its h3 at the top tier', async () => {
	const outside = document.createElement('h2');
	outside.textContent = 'Page section';
	document.body.append(outside);
	onTestFinished(() => outside.remove());
	await render(ProseDocumentHarness, {
		html: '<h3>Three</h3><p>Text</p><h4>Four</h4><p>Text</p>'
	});

	expect(getComputedStyle(part('h3')).fontSize).toBe('24px');
});

test('blocks are 16px apart, and each heading tier starts further below the block before it', async () => {
	const { rerender } = await render(ProseDocumentHarness, {
		html: '<p id="p1">Text</p><h2>Two</h2><p id="p2">Text</p><h3>Three</h3><p id="p3">Text</p><h4>Four</h4><p>Text</p>'
	});

	near(gap('#p1', 'h2'), 48, 'h2');
	near(gap('#p2', 'h3'), 32, 'h3');
	near(gap('#p3', 'h4'), 24, 'h4');

	await rerender({
		html: '<p id="p1">Text</p><p id="p2">Text</p><h3>Three</h3><p id="p3">Text</p><h4>Four</h4><p>Text</p>'
	});
	expect(getComputedStyle(part('#p2')).marginBlockStart).toBe('16px');
	near(gap('#p2', 'h3'), 48, 'h3 without an h2');
	near(gap('#p3', 'h4'), 32, 'h4 without an h2');
});

test('a paragraph or a heading right after a heading starts 12px below it', async () => {
	await render(ProseDocumentHarness, {
		html: '<h2>Two</h2><h3>Three</h3><p id="after-h3">Text</p><h4>Four</h4><p id="after-h4">Text</p>'
	});

	near(gap('h2', 'h3'), 12, 'h3 after h2');
	near(gap('h3', '#after-h3'), 12, 'text after h3');
	near(gap('h4', '#after-h4'), 12, 'text after h4');
});

test('list items and a nested list start 8px below the item before them', async () => {
	await render(ProseDocumentHarness, {
		html: '<ul><li>One</li><li id="two">Two<ul><li>Two a</li><li>Two b</li></ul></li></ul>'
	});

	expect(getComputedStyle(part('#two')).marginBlockStart).toBe('8px');
	expect(getComputedStyle(part('#two > ul')).marginBlockStart).toBe('8px');
	expect(getComputedStyle(part('#two li + li')).marginBlockStart).toBe('8px');
});

test('a document is 544px wide, and the measure property or a max width on it sets another', async () => {
	const html = '<p>Text</p>';
	const { rerender } = await render(ProseDocumentHarness, { html });

	expect(rect(element('prose')).width).toBe(544);

	await rerender({ html, style: '--palta-prose-measure: none' });
	expect(rect(element('prose')).width).toBe(900);

	await rerender({ html, style: 'max-inline-size: 600px' });
	expect(rect(element('prose')).width).toBe(600);
});

test('at the default size the root has no width limit', async () => {
	await render(ProseDocumentHarness, { html: '<p>Text</p>', size: 'default' });

	expect(getComputedStyle(element('prose')).maxInlineSize).toBe('none');
});

test('inline code in a document is the mono font on the well fill, with no edge', async () => {
	await render(ProseDocumentHarness, { html: '<p>Run <code>backup --dry-run</code> first.</p>' });
	const code = part('code');
	const style = getComputedStyle(code);

	expect(style.backgroundColor).toBe(resolve('var(--palta-color-well)', code));
	expect(style.boxShadow).toBe('none');
	expect(style.fontSize).toBe('14px');
	near(parseFloat(style.paddingInlineStart), 0.3 * 14, 'padding', 0.01);
	near(parseFloat(style.paddingInlineEnd), 0.3 * 14, 'padding', 0.01);
	if (CSS.supports('box-decoration-break', 'slice')) {
		expect(style.getPropertyValue('box-decoration-break')).toBe('slice');
	}
});

test('lines that hold inline code in a document are as tall as lines without it', async () => {
	await render(ProseDocumentHarness, {
		html: '<p>Set <code>retention.days</code> to the number of days to keep. The job reads <code>backup.toml</code> when it starts, and <code>--dry-run</code> prints the plan without copying anything. Snapshots older than the limit are removed after each run, and the log lists each one it removes.</p>',
		style: 'max-inline-size: 358px'
	});
	const height = rect(part('p')).height;
	const lines = Math.round(height / 26);
	const codeLines = new Set(
		[...element('prose').querySelectorAll('code')].map((code) => Math.round(rect(code).top))
	);

	expect(lines).toBeGreaterThanOrEqual(5);
	expect(codeLines.size).toBeGreaterThanOrEqual(2);
	expect(height).toBe(lines * 26);
});

test('document paragraphs, list items and headings wrap pretty', async () => {
	await render(ProseDocumentHarness, {
		html: '<h2>Two</h2><p>Text</p><ul><li>Item</li></ul>'
	});

	wrapsPretty({ p: part('p'), li: part('li'), h2: part('h2') });
});

test('document table cells are 14px on 20px lines', async () => {
	await render(ProseDocumentHarness, {
		html: '<table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>retention</td></tr></tbody></table>'
	});

	expect(type('th')).toBe('14px/20px');
	expect(type('td')).toBe('14px/20px');
});

test('in forced colors document inline code has no outline', async (context) => {
	await forcedColors(context);
	await render(ProseDocumentHarness, { html: '<p>Run <code>backup --dry-run</code> first.</p>' });

	expect(getComputedStyle(part('code')).outlineStyle).toBe('none');
});
