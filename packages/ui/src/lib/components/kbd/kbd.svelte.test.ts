import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Kbd from './Kbd.svelte';
import KbdHarness from './KbdHarness.test.svelte';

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

	for (const surface of ['base', 'card', 'overlay']) {
		const withKeys = page.getByTestId(`with-${surface}`).element().getBoundingClientRect();
		const without = page.getByTestId(`without-${surface}`).element().getBoundingClientRect();
		expect(withKeys.height).toBe(without.height);
	}
});

test('has no axe violations on the base, card and overlay surfaces', async () => {
	const { container } = await render(KbdHarness);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
	expect(results.incomplete.find((rule) => rule.id === 'color-contrast')).toBeUndefined();
	const contrast = results.passes.find((rule) => rule.id === 'color-contrast');
	expect(contrast?.nodes.filter((node) => String(node.target[0]).includes('kbd'))).toHaveLength(6);
});
