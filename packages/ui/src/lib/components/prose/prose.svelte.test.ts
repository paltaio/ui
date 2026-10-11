import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Prose from './Prose.svelte';
import ProseHarness from './ProseHarness.test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const token = (name: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();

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
