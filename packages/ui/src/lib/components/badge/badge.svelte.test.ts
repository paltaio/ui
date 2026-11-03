import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconSpinner, iconStatusInfo } from '../../icons/index.js';
import { markup } from '../shared.test.utils.js';
import StatusBadge from '../status-badge/StatusBadge.svelte';
import { resolve, shownColors } from '../style.test.utils.js';
import Badge from './Badge.svelte';
import BadgeTones from './BadgeTones.test.svelte';
import type { BadgeTone } from './types.js';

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

test('in carbon no tone tints the fill or the ring: soft badges share one fill and outline badges one ring', async () => {
	const { container } = await render(BadgeTones);
	const styles = (variant: string) =>
		[...container.querySelectorAll(`span.palta-badge[data-variant="${variant}"]`)].map((node) =>
			getComputedStyle(node)
		);

	expect(new Set(styles('soft').map((style) => style.backgroundColor)).size).toBe(1);
	expect(new Set(styles('outline').map((style) => style.boxShadow)).size).toBe(1);
});

test('a status tone colors the text', async () => {
	const tones: BadgeTone[] = ['success', 'progress', 'info', 'warning', 'danger'];
	for (const tone of tones) {
		const { unmount } = await render(Badge, { tone, children: text(tone) });
		const badge = page.getByText(tone, { exact: true }).element().parentElement!;

		expect(getComputedStyle(badge).color, tone).toBe(
			resolve(`var(--palta-color-status-${tone})`, badge)
		);
		await unmount();
	}
});

test('a status badge colors its glyph and keeps its text in the content color', async () => {
	const cases: ['soft' | 'outline' | 'ghost', BadgeTone, string, string][] = [
		['soft', 'success', 'content-primary', 'status-success'],
		['outline', 'success', 'content-primary', 'status-success'],
		['soft', 'disabled', 'content-secondary', 'status-disabled'],
		['ghost', 'success', 'content-secondary', 'status-success']
	];
	for (const [variant, status, word, glyph] of cases) {
		const { unmount } = await render(StatusBadge, { status, variant, children: text('State') });
		const badge = page.getByText('State', { exact: true }).element().parentElement!;
		const icon = badge.querySelector('svg')!;
		const what = `${variant} ${status}`;

		expect(getComputedStyle(badge).color, `${what} word`).toBe(
			resolve(`var(--palta-color-${word})`, badge)
		);
		expect(getComputedStyle(icon).color, `${what} glyph`).toBe(
			resolve(`var(--palta-color-${glyph})`, badge)
		);
		await unmount();
	}
});

test("in paper a soft badge is its tone's chip with no edge, and a status badge's word takes the tone's chip word", async () => {
	const html = document.documentElement;
	html.dataset.theme = 'paper';
	onTestFinished(() => html.removeAttribute('data-theme'));
	await render(StatusBadge, { status: 'info', variant: 'soft', children: text('Running') });
	const badge = page.getByText('Running', { exact: true }).element().parentElement!;
	const style = getComputedStyle(badge);

	expect(style.backgroundColor).toBe(resolve('var(--palta-color-chip-info)', badge));
	expect(shownColors(style.boxShadow)).toEqual([]);
	expect(style.color).toBe(resolve('var(--palta-color-chip-word-info)', badge));
});

test('a status badge icon can be replaced', async () => {
	const { container } = await render(StatusBadge, {
		status: 'info',
		icon: iconSpinner,
		children: text('Running')
	});

	expect(container.querySelector('svg')?.innerHTML).toBe(markup(iconSpinner));
});

test('every tone and variant has no axe violations on the base, card and overlay surfaces', async () => {
	const { container } = await render(BadgeTones);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
	expect(results.incomplete.find((rule) => rule.id === 'color-contrast')).toBeUndefined();
	expect(results.passes.find((rule) => rule.id === 'color-contrast')?.nodes.length).toBe(189);
});
