import axe from 'axe-core';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconClose } from '../../icons/index.js';
import { forcedColors } from '../style.test.utils.js';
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

test('an icon keeps its width beside text in a box sized to its content, inline and in a flex row', async () => {
	const { container } = await render(Icon, { icon: iconClose });
	container.append('Close');
	Object.assign(container.style, { inlineSize: 'min-content', whiteSpace: 'nowrap' });

	for (const display of ['block', 'inline-flex']) {
		container.style.display = display;
		expect(container.scrollWidth, display).toBeLessThanOrEqual(container.clientWidth);
	}
});

test('in forced colors an icon given a theme color on its svg takes the forced text color', async (context) => {
	const system = await forcedColors(context);
	const { container } = await render(Icon, {
		icon: iconClose,
		style: 'color: var(--palta-color-status-success)'
	});
	const icon = container.querySelector('svg')!;

	expect(getComputedStyle(icon).color).toBe(system('CanvasText'));
});
