import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	iconStatusDangerFill,
	iconStatusFailedFill,
	iconStatusInfoFill,
	iconStatusNeutral,
	iconStatusProgressFill,
	iconStatusRunning,
	iconStatusStoppedFill,
	iconStatusSuccessFill,
	iconStatusWaitingFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';
import { markup } from '../shared.test.utils.js';
import { computed, overlap, rect } from '../style.test.utils.js';
import StatusBadge from './StatusBadge.svelte';
import StatusBadgeHarness from './StatusBadgeHarness.test.svelte';
import type { StatusBadgeState } from './types.js';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

test('a status badge takes the tone and the glyph of its status', async () => {
	const glyphs: [BadgeTone, IconData][] = [
		['neutral', iconStatusNeutral],
		['success', iconStatusSuccessFill],
		['progress', iconStatusProgressFill],
		['info', iconStatusInfoFill],
		['warning', iconStatusWarningFill],
		['danger', iconStatusDangerFill],
		['disabled', iconStatusNeutral]
	];
	for (const [status, glyph] of glyphs) {
		const { unmount } = await render(StatusBadge, { status, children: text(status) });
		const badge = page.getByText(status, { exact: true }).element().parentElement!;

		expect(badge.dataset.tone).toBe(status);
		expect(badge.querySelector('svg')?.innerHTML, status).toBe(markup(glyph));
		await unmount();
	}
});

test('a status badge takes the tone and the glyph of its state', async () => {
	const states: [StatusBadgeState, BadgeTone, IconData][] = [
		['done', 'success', iconStatusSuccessFill],
		['running', 'progress', iconStatusRunning],
		['waiting', 'info', iconStatusWaitingFill],
		['attention', 'warning', iconStatusWarningFill],
		['failed', 'danger', iconStatusFailedFill],
		['stopped', 'neutral', iconStatusStoppedFill]
	];
	for (const [state, tone, glyph] of states) {
		const { unmount } = await render(StatusBadge, { state, children: text(state) });
		const badge = page.getByText(state, { exact: true }).element().parentElement!;

		expect(badge.dataset.tone, state).toBe(tone);
		expect(badge.querySelector('svg')?.innerHTML, state).toBe(markup(glyph));
		await unmount();
	}
});

const box = () => page.getByTestId('box').element();
const reasonButton = (reason: string) => page.getByRole('button', { name: reason, exact: true });
const slots = (group: Element) => [...group.children].map((el) => el.getAttribute('data-slot'));

const longReason =
	'The install step exited with status 1: 3 packages could not be resolved against the registry mirror, ' +
	'which answered 503 to every request for 10 minutes before the step timed out. The run kept its ' +
	'cache, so a retry starts from the install step and the earlier steps are not run again, ' +
	'unless the lockfile changed.';

test('with no reason or an empty one and no action, the badge is the root and has no id', async () => {
	for (const reason of [undefined, '']) {
		const { unmount } = await render(StatusBadgeHarness, { reason });
		const what = reason === undefined ? 'no reason' : 'an empty reason';

		expect(slots(box()), what).toEqual(['badge']);
		expect(box().firstElementChild!.hasAttribute('id'), what).toBe(false);
		await unmount();
	}
});

test('a reason renders after the badge as a button named by the whole text, with no title', async () => {
	await render(StatusBadgeHarness, { reason: longReason });
	const group = box().firstElementChild!;

	expect(group.getAttribute('data-slot')).toBe('status-badge-group');
	expect(slots(group)).toEqual(['badge', 'status-badge-reason']);
	await expect
		.element(reasonButton(longReason))
		.toHaveAttribute('data-slot', 'status-badge-reason');
	expect(group.querySelector('[title]')).toBeNull();
});

test("a press on the reason opens a card named by the badge's words that holds the whole reason, and the open reason has no description", async () => {
	await render(StatusBadgeHarness, { reason: longReason });
	await reasonButton(longReason).click();
	const card = page.getByRole('dialog', { name: 'Failed', exact: true });

	await expect.element(card).toBeVisible();
	expect(card.element().textContent?.trim()).toBe(longReason);
	await expect.element(reasonButton(longReason)).toHaveAttribute('aria-expanded', 'true');
	await expect.element(reasonButton(longReason)).not.toHaveAttribute('aria-describedby');
});

test("the badge keeps the id it is given, and the reason's card is named through it", async () => {
	await render(StatusBadgeHarness, { reason: 'Cancelled by its owner.', id: 'export-state' });
	const badge = page.getByTestId('word').element().parentElement!;
	expect(badge.id).toBe('export-state');

	await reasonButton('Cancelled by its owner.').click();
	await expect
		.element(page.getByRole('dialog', { name: 'Failed', exact: true }))
		.toHaveAttribute('aria-labelledby', 'export-state');
});

test('in a 200px box a long reason shows two caption lines and a short one a single line', async () => {
	const line = Number.parseFloat(computed('line-height', 'var(--palta-leading-caption)'));
	const cases: [string, number][] = [
		[longReason, 2],
		['Cancelled by its owner.', 1]
	];
	for (const [reason, lines] of cases) {
		const { unmount } = await render(StatusBadgeHarness, { reason, width: '200px' });
		const height = rect(reasonButton(reason).element()).height;

		expect(Math.abs(height - lines * line), `${lines} line(s): ${height}px`).toBeLessThan(0.5);
		await unmount();
	}
});

test("the reason starts under the badge's word, soft and ghost, in both directions", async () => {
	const reason = 'Paused by an admin during storage maintenance.';
	for (const variant of ['soft', 'ghost'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			const { unmount } = await render(StatusBadgeHarness, { reason, variant, dir });
			const word = rect(page.getByTestId('word').element());
			const button = rect(reasonButton(reason).element());
			const offset = dir === 'ltr' ? button.left - word.left : button.right - word.right;

			expect(Math.abs(offset), `${variant} ${dir}: ${offset}px`).toBeLessThan(0.5);
			await unmount();
		}
	}
});

test('the action comes after the reason, and right after the badge without one', async () => {
	const { rerender } = await render(StatusBadgeHarness, { reason: longReason, retry: true });
	const group = () => box().firstElementChild!;

	expect(slots(group())).toEqual(['badge', 'status-badge-reason', 'status-badge-action']);

	await rerender({ reason: undefined });
	expect(slots(group())).toEqual(['badge', 'status-badge-action']);
});

test('in a box narrower than its content, the action stays clear of the badge and the reason, and the reason keeps a readable width', async () => {
	const readable = Number.parseFloat(computed('inline-size', 'calc(var(--palta-space-8) * 5)'));
	for (const variant of ['soft', 'ghost'] as const) {
		const { unmount } = await render(StatusBadgeHarness, {
			reason: longReason,
			retry: true,
			variant,
			width: '80px'
		});
		const badge = rect(page.getByTestId('word').element().parentElement!);
		const reason = rect(reasonButton(longReason).element());
		const action = rect(page.getByRole('button', { name: 'Retry', exact: true }).element());

		expect(overlap(action, badge), `${variant}: the action over the badge`).toBe(false);
		expect(overlap(action, reason), `${variant}: the action over the reason`).toBe(false);
		expect(reason.width, `${variant}: the reason's width`).toBeGreaterThanOrEqual(readable - 0.5);
		await unmount();
	}
});

test("the reason's card is wide, and its text wraps pretty where the engine can", async () => {
	await render(StatusBadgeHarness, { reason: longReason });
	await reasonButton(longReason).click();
	const card = page.getByRole('dialog', { name: 'Failed', exact: true });

	await expect.element(card).toHaveAttribute('data-width', 'wide');
	if (CSS.supports('text-wrap', 'pretty')) {
		const text = card.element().querySelector('.palta-status-badge-card-text');
		expect(text && getComputedStyle(text).getPropertyValue('text-wrap-style')).toBe('pretty');
	}
});

test('badges with actions in one column put their actions at one x, inside the column when it is narrow', async () => {
	const reasons = [
		'Disk quota exceeded.',
		'The nightly backup stopped at the upload step: the storage target refused new writes after ' +
			'the volume reached its quota, and 14 of 32 archives were not copied. Free space or raise ' +
			'the quota to resume.'
	];
	const room = Number.parseFloat(
		computed('inline-size', 'calc(var(--palta-space-8) * 9 + var(--palta-space-3))')
	);
	for (const width of [600, 300]) {
		const column = document.body.appendChild(document.createElement('div'));
		column.style.inlineSize = `${width}px`;
		onTestFinished(() => column.remove());
		for (const reason of reasons) {
			const cell = column.appendChild(document.createElement('div'));
			await render(StatusBadgeHarness, { target: cell, props: { reason, retry: true } });
		}
		const groups = [...column.querySelectorAll('[data-slot="status-badge-group"]')];
		const starts = groups.map((group) => rect(group).left);
		const actions = groups.map((group) =>
			rect(group.querySelector('[data-slot="status-badge-action"]')!)
		);

		expect(Math.abs(actions[0].left - actions[1].left), `${width}px: one x`).toBeLessThan(0.5);
		if (width === 600) {
			for (const [index, action] of actions.entries()) {
				const offset = action.left - starts[index];
				expect(Math.abs(offset - room), `600px, reason ${index}: ${offset}px`).toBeLessThan(0.5);
			}
		} else {
			const end = rect(column).right;
			for (const [index, action] of actions.entries()) {
				expect(action.right, `300px, reason ${index}: inside the column`).toBeLessThanOrEqual(
					end + 0.5
				);
			}
		}
	}
});
