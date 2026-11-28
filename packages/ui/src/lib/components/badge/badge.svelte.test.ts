import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconSpinner, iconStatusInfo } from '../../icons/index.js';
import { markup } from '../shared.test.utils.js';
import StatusBadge from '../status-badge/StatusBadge.svelte';
import { forcedColors, line, lines, resolve, shownColors } from '../style.test.utils.js';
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

test("a soft badge is its tone's tint with no ring, and its words are in the tone's ink", async () => {
	const tones: [BadgeTone, string, string][] = [
		['neutral', 'tone-neutral-tint', 'content-primary'],
		['success', 'tone-success-tint', 'tone-success-ink'],
		['progress', 'tone-info-tint', 'tone-info-ink'],
		['info', 'tone-info-tint', 'tone-info-ink'],
		['warning', 'tone-warning-tint', 'tone-warning-ink'],
		['danger', 'tone-danger-tint', 'tone-danger-ink']
	];
	for (const [tone, tint, ink] of tones) {
		const { unmount } = await render(Badge, { tone, children: text(tone) });
		const badge = page.getByText(tone, { exact: true }).element().parentElement!;
		const style = getComputedStyle(badge);

		expect(style.backgroundColor, tone).toBe(resolve(`var(--palta-color-${tint})`, badge));
		expect(shownColors(style.boxShadow), tone).toEqual([]);
		expect(style.color, tone).toBe(resolve(`var(--palta-color-${ink})`, badge));
		await unmount();
	}
});

test('a status badge colors its glyph and keeps its text in the content color', async () => {
	const cases: ['soft' | 'outline' | 'ghost', BadgeTone, string, string][] = [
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

test('in forced colors a hovered soft or ghost badge link has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	for (const variant of ['soft', 'ghost'] as const) {
		const { unmount } = await render(Badge, { href: '#docs', variant, children: text('Docs') });
		const link = page.getByRole('link', { name: 'Docs', exact: true });

		await userEvent.hover(link);
		expect(link.element().matches(':hover')).toBe(true);
		expect(lines(link.element()), variant).toContainEqual(line(system('Highlight')));
		await unmount();
	}
});
