import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { tab } from '../shared.test.utils.js';
import { forcedColors, inkPixels, line, outline } from '../style.test.utils.js';
import Kbd from './Kbd.svelte';
import KbdHarness from './KbdHarness.test.svelte';
import KbdMenu from './KbdMenu.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

test('renders a kbd element around its children', async () => {
	const screen = await render(Kbd, { children: text('Esc'), title: 'Escape' });
	const kbd = screen.getByTitle('Escape');

	expect(kbd.element().tagName).toBe('KBD');
	await expect.element(kbd).toHaveAttribute('data-slot', 'kbd');
	await expect.element(kbd).toHaveTextContent('Esc');
});

test('merges class values after its own class', async () => {
	const { container } = await render(Kbd, { class: ['extra', { active: true }] });

	expect([...(container.querySelector('kbd')?.classList ?? [])]).toEqual([
		'palta-kbd',
		'extra',
		'active'
	]);
});

test('uses the sans font of the surrounding text', async () => {
	const { container } = await render(KbdHarness);
	const kbd = container.querySelector('kbd');
	if (!kbd) throw new Error('kbd not rendered');

	expect(getComputedStyle(kbd).fontFamily).toBe(getComputedStyle(document.body).fontFamily);
});

test('key caps keep the height of a line of body text', async () => {
	await render(KbdHarness);
	const withKeys = page.getByTestId('with-base').element().getBoundingClientRect();
	const without = page.getByTestId('without-base').element().getBoundingClientRect();

	expect(withKeys.height).toBe(without.height);
});

test('has no axe violations on the base, card and overlay surfaces', async () => {
	const { container } = await render(KbdHarness);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
	expect(results.incomplete.find((rule) => rule.id === 'color-contrast')).toBeUndefined();
	const contrast = results.passes.find((rule) => rule.id === 'color-contrast');
	expect(contrast?.nodes.filter((node) => String(node.target[0]).includes('kbd'))).toHaveLength(6);
});

test("in forced colors the key caps of a highlighted menu item have their edge in the item's HighlightText", async (context) => {
	const system = await forcedColors(context);
	await render(KbdMenu);
	await tab(page.getByRole('button', { name: 'Actions' }));
	await userEvent.keyboard('{Enter}');
	const search = page.getByRole('menuitem', { name: /^Search/ });
	await expect.element(search).toHaveFocus();
	const caps = [...search.element().querySelectorAll('.palta-kbd')];

	expect(caps).toHaveLength(2);
	for (const cap of caps) {
		expect(outline(cap), cap.textContent ?? '').toEqual(line(system('HighlightText')));
	}
});

test("in forced colors the mark of a key cap at rest is painted in the cap's CanvasText", async (context) => {
	const system = await forcedColors(context);
	await render(KbdMenu);
	const caps = page.getByTestId('rest').element().querySelectorAll<HTMLElement>('.palta-kbd');
	const cap = [...caps].find((node) => node.querySelector('.palta-kbd-mark'))!;
	const want = system('CanvasText').match(/\d+/g)!.slice(0, 3).map(Number);
	// At the harness's zoom of 4 the cap's 1px edge is 4px wide and its corners round over 16px; 8px
	// in leaves only the glyph.
	const glyph = await inkPixels(cap, 8);

	// Most of the glyph's pixels take its full color; only its antialiased edge lies between.
	expect(glyph.length).toBeGreaterThan(0);
	const counts = Map.groupBy(glyph, (pixel) => pixel.join());
	const most = [...counts.values()].reduce((a, b) => (b.length > a.length ? b : a))[0];
	expect(
		most.reduce((sum, c, i) => sum + Math.abs(c - want[i]), 0),
		`the glyph's most common pixel ${most} against ${want}`
	).toBeLessThanOrEqual(30);
});
