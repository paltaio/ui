import axe from 'axe-core';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { forcedColors } from '../style.test.utils.js';
import Separator from './Separator.svelte';
import SeparatorHarness from './SeparatorHarness.test.svelte';

const rect = (testId: string) => page.getByTestId(testId).element().getBoundingClientRect();

test('is decorative by default: no role and no orientation for assistive technology', async () => {
	const { container } = await render(Separator);
	const separator = container.querySelector('[data-slot="separator"]');

	expect(separator?.getAttribute('data-orientation')).toBe('horizontal');
	expect(separator?.hasAttribute('role')).toBe(false);
	expect(separator?.hasAttribute('aria-orientation')).toBe(false);
	expect(page.getByRole('separator').query()).toBeNull();
});

test('decorative={false} renders a separator, with aria-orientation only when vertical', async () => {
	const { rerender } = await render(Separator, { decorative: false });
	const separator = page.getByRole('separator');

	await expect.element(separator).toHaveAttribute('data-slot', 'separator');
	await expect.element(separator).not.toHaveAttribute('aria-orientation');

	await rerender({ decorative: false, orientation: 'vertical' });
	await expect.element(separator).toHaveAttribute('aria-orientation', 'vertical');
	await expect.element(separator).toHaveAttribute('data-orientation', 'vertical');
});

test('a horizontal separator is a hairline across block and flex column layouts', async () => {
	await render(SeparatorHarness);

	for (const name of ['block', 'column']) {
		const separator = rect(`${name}-separator`);
		expect(separator.height).toBe(1);
		expect(separator.width).toBe(rect(name).width);
	}
});

test('a vertical separator stretches to the height of its flex or grid row', async () => {
	await render(SeparatorHarness);

	for (const name of ['row', 'grid']) {
		const separator = rect(`${name}-separator`);
		expect(separator.width).toBe(1);
		expect(separator.height).toBe(rect(name).height);
	}
});

test('in a button group it looks like the dividers between segments', async () => {
	await render(SeparatorHarness);

	for (const variant of ['soft', 'ghost', 'primary', 'danger']) {
		const group = page.getByRole('group', { name: `Navigation ${variant}` }).element();
		const separator = group.querySelector('[data-slot="separator"]');
		const forward = page.getByRole('button', { name: `Forward ${variant}` }).element();
		if (!separator) throw new Error('separator not rendered');
		const divider = getComputedStyle(forward, '::before');
		const groupRect = group.getBoundingClientRect();
		const separatorRect = separator.getBoundingClientRect();

		expect(groupRect.height).toBe(forward.getBoundingClientRect().height);
		expect(separatorRect.width).toBe(1);
		expect(separatorRect.top - groupRect.top).toBe(parseFloat(divider.top));
		expect(separatorRect.height).toBe(parseFloat(divider.height));
		expect(getComputedStyle(separator).backgroundColor).toBe(divider.backgroundColor);
	}
});

test('merges class values and passes other attributes to the element', async () => {
	const { container } = await render(Separator, { class: ['extra', { active: true }], id: 'rule' });
	const separator = container.querySelector('[data-slot="separator"]');

	expect([...(separator?.classList ?? [])]).toEqual(['palta-separator', 'extra', 'active']);
	expect(separator?.id).toBe('rule');
});

test('has no axe violations, in a button group included', async () => {
	const { container } = await render(SeparatorHarness);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
	expect(page.getByRole('separator').all()).toHaveLength(4);
});

test('in forced colors the line is CanvasText', async (context) => {
	const system = await forcedColors(context);
	const { container } = await render(Separator);
	const separator = container.querySelector('[data-slot="separator"]');
	if (!separator) throw new Error('no separator');

	expect(getComputedStyle(separator).backgroundColor).toBe(system('CanvasText'));
});
