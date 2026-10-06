import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconSpinner, iconStatusInfo } from '../../icons/index.js';
import StatusBadge from '../status-badge/StatusBadge.svelte';
import Badge from './Badge.svelte';
import BadgeTones from './BadgeTones.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

test('renders a neutral badge with its children', async () => {
	await render(Badge, { children: text('12') });
	const badge = page.getByText('12').element().parentElement;

	expect(badge?.tagName).toBe('SPAN');
	expect(badge?.dataset.slot).toBe('badge');
	expect(badge?.dataset.tone).toBe('neutral');
	expect(badge?.querySelector('svg')).toBeNull();
});

test('shows a decorative icon before the children', async () => {
	await render(Badge, { tone: 'info', icon: iconStatusInfo, children: text('Running') });
	const badge = page.getByText('Running').element().parentElement;

	expect(badge?.firstElementChild?.getAttribute('data-slot')).toBe('icon');
	expect(badge?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
});

test('renders a link with an icon after the children when href and iconEnd are set', async () => {
	await render(Badge, { href: '/docs', iconEnd: iconStatusInfo, children: text('Docs') });
	const link = page.getByRole('link', { name: 'Docs', exact: true });

	await expect.element(link).toHaveAttribute('href', '/docs');
	await expect.element(link).toHaveAttribute('data-slot', 'badge');
	expect(link.element().lastElementChild?.getAttribute('data-slot')).toBe('icon');
});

test('a status badge takes the tone and icon of its status', async () => {
	await render(StatusBadge, { status: 'danger', children: text('Failed') });
	const badge = page.getByText('Failed').element().parentElement;

	expect(badge?.dataset.tone).toBe('danger');
	expect(badge?.querySelector('svg')?.innerHTML).toBeTruthy();
});

test('a status badge icon can be replaced', async () => {
	const { container } = await render(StatusBadge, {
		status: 'info',
		icon: iconSpinner,
		children: text('Running')
	});
	const expected = document.createElement('div');
	expected.innerHTML = iconSpinner.body;

	expect(container.querySelector('svg')?.innerHTML).toBe(expected.innerHTML);
});

test('every tone and variant has no axe violations on the base, card and overlay surfaces', async () => {
	const { container } = await render(BadgeTones);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
	expect(results.incomplete.find((rule) => rule.id === 'color-contrast')).toBeUndefined();
	expect(results.passes.find((rule) => rule.id === 'color-contrast')?.nodes.length).toBe(162);
});
