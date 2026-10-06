import axe from 'axe-core';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconClose } from '../../icons/index.js';
import Icon from './Icon.svelte';

const violations = async (container: HTMLElement) => (await axe.run(container)).violations;

test('renders the icon data, hidden from assistive technology without a label', async () => {
	const { container } = await render(Icon, { icon: iconClose });
	const svg = container.querySelector('svg');

	expect(svg?.getAttribute('viewBox')).toBe(iconClose.viewBox);
	expect(svg?.querySelector('path')).not.toBeNull();
	expect(svg?.getAttribute('data-slot')).toBe('icon');
	expect(svg?.getAttribute('aria-hidden')).toBe('true');
	expect(svg?.hasAttribute('role')).toBe(false);
	expect(await violations(container)).toEqual([]);
});

test('is an image named by its label', async () => {
	const { container } = await render(Icon, { icon: iconClose, label: 'Close' });
	const img = page.getByRole('img', { name: 'Close' });

	await expect.element(img).toHaveAttribute('role', 'img');
	await expect.element(img).toHaveAttribute('aria-label', 'Close');
	await expect.element(img).not.toHaveAttribute('aria-hidden');
	expect(await violations(container)).toEqual([]);
});

test('merges class values after its own class', async () => {
	const { container } = await render(Icon, {
		icon: iconClose,
		class: ['extra', { active: true, inactive: false }]
	});

	expect([...(container.querySelector('svg')?.classList ?? [])]).toEqual([
		'palta-icon',
		'extra',
		'active'
	]);
});
