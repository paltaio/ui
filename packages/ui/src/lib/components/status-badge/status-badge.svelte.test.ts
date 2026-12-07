import lateFont from '@paltaio/ui-tokens/fonts/jetbrains-mono/jetbrains-mono-latin-wght-normal.woff2?url';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeAll, expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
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
import { frames, markup, parkMouse, start, tab, wait } from '../shared.test.utils.js';
import { computed, finish, overlap, rect } from '../style.test.utils.js';
import StatusBadge from './StatusBadge.svelte';
import StatusBadgeHarness from './StatusBadgeHarness.test.svelte';
import type { StatusBadgeState } from './types.js';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

// Which reasons fit depends on the font, so the page's font loads before any badge renders.
// After a harness with a Start field the mouse rests on that field, so no reason of the next
// harness renders under it.
beforeAll(() => document.fonts.load(`12px ${getComputedStyle(document.body).fontFamily}`));
afterEach(parkMouse);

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
const end = () => page.getByRole('textbox', { name: 'End' });
const card = () => page.getByRole('dialog', { name: 'Failed', exact: true });

/** The reason in the harness's box, in either form. */
const reasonSlot = () =>
	box().querySelector<HTMLElement>('[data-slot="status-badge-reason"]') ??
	(() => {
		throw new Error('the box holds no reason');
	})();

/** The tag of the harness's reason: `BUTTON` while it is a card trigger, `SPAN` while plain. */
const form = () => reasonSlot().tagName;

/** Resizes the harness's box through its style alone, with no change of any prop. */
const resize = (width: string) => {
	box().style.inlineSize = width;
};

const longReason =
	'The install step exited with status 1: 3 packages could not be resolved against the registry mirror, ' +
	'which answered 503 to every request for 10 minutes before the step timed out. The run kept its ' +
	'cache, so a retry starts from the install step and the earlier steps are not run again, ' +
	'unless the lockfile changed.';
/** Two lines at 288px, the widest a reason gets; cut at 179px, a reason's width in a 200px box. */
const maintenance = 'Paused by an admin during storage maintenance. Resumes when it ends.';
/** Two lines at 179px. */
const paused = 'Paused by an admin for storage maintenance.';
/** Milliseconds past a HoverCard's 250ms open delay, for a pointer resting on a reason. */
const pastOpenDelay = 400;

test('with no reason or an empty one and no action, the badge is the root and has no id', async () => {
	for (const reason of [undefined, '']) {
		const { unmount } = await render(StatusBadgeHarness, { reason });
		const what = reason === undefined ? 'no reason' : 'an empty reason';

		expect(slots(box()), what).toEqual(['badge']);
		expect(box().firstElementChild!.hasAttribute('id'), what).toBe(false);
		await unmount();
	}
});

test('a reason that fits renders as plain text: no button, underline, trigger attributes or tab stop, and a press opens nothing', async () => {
	await render(StatusBadgeHarness, { reason: maintenance, width: '320px', fields: true });
	await frames(3);
	const group = box().firstElementChild!;
	const reason = reasonSlot();

	expect(slots(group)).toEqual(['badge', 'status-badge-reason']);
	expect(reason.tagName).toBe('SPAN');
	expect(group.querySelector('button')).toBeNull();
	const triggerAttributes = [
		'data-underline',
		'aria-haspopup',
		'aria-expanded',
		'aria-controls',
		'data-state',
		'tabindex'
	];
	expect(triggerAttributes.filter((name) => reason.hasAttribute(name))).toEqual([]);

	await start().click();
	await userEvent.tab();
	await expect.element(end()).toHaveFocus();

	await page.elementLocator(reason).click();
	await wait(pastOpenDelay);
	expect(page.getByRole('dialog').query()).toBeNull();
});

test('a reason the two lines cut renders as a button named by the whole text, with no title', async () => {
	await render(StatusBadgeHarness, { reason: longReason, width: '200px' });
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

	await expect.element(card()).toBeVisible();
	expect(card().element().textContent?.trim()).toBe(longReason);
	await expect.element(reasonButton(longReason)).toHaveAttribute('aria-expanded', 'true');
	await expect.element(reasonButton(longReason)).not.toHaveAttribute('aria-describedby');
});

test("the badge keeps the id it is given, and the reason's card is named through it", async () => {
	await render(StatusBadgeHarness, { reason: longReason, id: 'export-state' });
	const badge = page.getByTestId('word').element().parentElement!;
	expect(badge.id).toBe('export-state');

	await reasonButton(longReason).click();
	await expect.element(card()).toHaveAttribute('aria-labelledby', 'export-state');
});

test('in a 200px box a long reason shows two caption lines and a short one a single line', async () => {
	const line = Number.parseFloat(computed('line-height', 'var(--palta-leading-caption)'));
	const cases: [string, number][] = [
		[longReason, 2],
		['Cancelled by its owner.', 1]
	];
	for (const [reason, lines] of cases) {
		const { unmount } = await render(StatusBadgeHarness, { reason, width: '200px' });
		const height = rect(reasonSlot()).height;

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
			const slot = rect(reasonSlot());
			const offset = dir === 'ltr' ? slot.left - word.left : slot.right - word.right;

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
		const reason = rect(reasonSlot());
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

	await expect.element(card()).toHaveAttribute('data-width', 'wide');
	if (CSS.supports('text-wrap', 'pretty')) {
		const text = card().element().querySelector('.palta-status-badge-card-text');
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

test('the reason follows its text in a box of one size', async () => {
	const { rerender } = await render(StatusBadgeHarness, { reason: longReason, width: '200px' });
	await expect.poll(form, { message: 'the long reason' }).toBe('BUTTON');

	await rerender({ reason: paused });
	await expect.poll(form, { message: 'a reason that fits on two lines' }).toBe('SPAN');

	await rerender({ reason: longReason });
	await expect.poll(form, { message: 'the long reason again' }).toBe('BUTTON');
});

/** The boxes of the group, the reason, its text and each of the text's lines. */
function reasonBoxes() {
	const reason = reasonSlot();
	const text = reason.querySelector('.palta-status-badge-reason-text')!;
	const range = document.createRange();
	range.selectNodeContents(text);
	return [reason.parentElement!, reason, text, ...range.getClientRects()].map((node) => {
		const { left, top, width, height } = node instanceof Element ? rect(node) : node;
		return [left, top, width, height];
	});
}

test('a focused reason stays a trigger after it fits, and turns plain in the same boxes and lines once focus leaves', async () => {
	await render(StatusBadgeHarness, {
		reason: maintenance,
		width: '200px',
		fields: true,
		typeset: true
	});
	await expect.element(reasonButton(maintenance)).toBeInTheDocument();
	await tab(reasonButton(maintenance));
	resize('320px');
	await frames(3);
	expect(form(), 'while focused').toBe('BUTTON');
	await expect.element(reasonButton(maintenance)).toHaveFocus();
	const trigger = reasonBoxes();

	await userEvent.tab();
	await expect.element(end()).toHaveFocus();
	await expect.poll(form, { message: 'after focus leaves' }).toBe('SPAN');
	const plain = reasonBoxes();
	expect(plain.length, 'the boxes and lines').toBe(trigger.length);
	const names = ['left', 'top', 'width', 'height'];
	for (const [index, values] of plain.entries()) {
		for (const [side, value] of values.entries()) {
			expect(Math.abs(value - trigger[index][side]), `box ${index}, ${names[side]}`).toBeLessThan(
				0.01
			);
		}
	}
});

test('a focused reason whose card is closed stays a trigger with focus after it fits, and Tab moves on from it', async () => {
	await render(StatusBadgeHarness, {
		reason: maintenance,
		width: '200px',
		fields: true
	});
	await expect.element(reasonButton(maintenance)).toBeInTheDocument();
	await tab(reasonButton(maintenance));
	await expect.element(card()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(card()).not.toBeInTheDocument();
	await expect.element(reasonButton(maintenance)).toHaveFocus();

	resize('320px');
	await frames(3);
	expect(form(), 'while focused').toBe('BUTTON');
	await expect.element(reasonButton(maintenance)).toHaveFocus();

	await userEvent.tab();
	await expect.element(end()).toHaveFocus();
	await expect.poll(form, { message: 'after focus leaves' }).toBe('SPAN');
});

test("a reason whose card a resting pointer opened stays a trigger after it fits until the card's exit ends, then turns plain", async () => {
	await render(StatusBadgeHarness, {
		reason: maintenance,
		width: '200px',
		fields: true
	});
	await parkMouse();
	await reasonButton(maintenance).hover();
	await expect.element(card()).toBeVisible();
	const node = card().element() as HTMLElement;
	resize('320px');
	await frames(3);
	const root = document.documentElement;
	root.style.setProperty('--palta-floating-duration', '10000ms');
	onTestFinished(() => {
		root.style.removeProperty('--palta-floating-duration');
	});

	await start().hover();
	await expect
		.poll(() => node.dataset.state === 'closed' || !node.isConnected, {
			message: 'the card closes'
		})
		.toBe(true);
	expect(node.isConnected, 'the card in its exit').toBe(true);
	expect(form(), 'while the card fades out').toBe('BUTTON');

	finish(node.getAnimations());
	await expect.poll(() => node.isConnected, { message: 'the card after its exit' }).toBe(false);
	await expect.poll(form, { message: 'after the card is gone' }).toBe('SPAN');
});

test('two dozen badges share one resize observer, and each reason takes the form its text calls for', async () => {
	const observers = new Set<ResizeObserver>();
	const observe = ResizeObserver.prototype.observe;
	ResizeObserver.prototype.observe = function (
		this: ResizeObserver,
		target: Element,
		options?: ResizeObserverOptions
	) {
		if (target.closest('[data-slot="status-badge-group"]')) observers.add(this);
		return observe.call(this, target, options);
	};
	onTestFinished(() => {
		ResizeObserver.prototype.observe = observe;
	});
	const column = document.body.appendChild(document.createElement('div'));
	onTestFinished(() => column.remove());
	const reasons = Array.from({ length: 24 }, (_, index) => (index % 2 ? longReason : paused));
	for (const reason of reasons) {
		const cell = column.appendChild(document.createElement('div'));
		await render(StatusBadgeHarness, { target: cell, props: { reason, width: '320px' } });
	}
	const tags = () =>
		[...column.querySelectorAll('[data-slot="status-badge-reason"]')].map((node) => node.tagName);

	await expect
		.poll(tags)
		.toEqual(reasons.map((reason) => (reason === longReason ? 'BUTTON' : 'SPAN')));
	expect(observers.size).toBe(1);
});

test('on the server a reason renders as plain text, with no button', async () => {
	const html = await commands.serverRender('StatusBadge', { state: 'failed', reason: longReason });

	expect(html).toMatch(/<span[^>]*data-slot="status-badge-reason"/);
	expect(html).not.toContain('<button');
});

test('a reason that fits in the page font and is cut in a web font that loads late turns into a trigger once the font is in', async () => {
	const family = `late-${crypto.randomUUID()}`;
	const style = document.head.appendChild(document.createElement('style'));
	style.textContent = `@font-face { font-family: '${family}'; src: url('${lateFont}?${family}') format('woff2'); font-display: block; }`;
	onTestFinished(() => style.remove());
	const reason =
		'Paused by an admin during storage maintenance. It resumes when the maintenance ends.';
	await render(StatusBadgeHarness, { reason, width: '320px' });
	await frames(3);
	expect(form(), 'in the page font').toBe('SPAN');

	box().style.fontFamily = `'${family}', ${getComputedStyle(box()).fontFamily}`;
	resize('300px');
	await expect.poll(form, { timeout: 5000, message: 'once the web font is in' }).toBe('BUTTON');
});

test('a reason that empties while focused with its card open, then comes back short, renders as plain text', async () => {
	const { rerender } = await render(StatusBadgeHarness, {
		reason: longReason,
		width: '200px',
		fields: true
	});
	await expect.element(reasonButton(longReason)).toBeInTheDocument();
	await tab(reasonButton(longReason));
	await expect.element(card()).toBeVisible();

	await rerender({ reason: '' });
	await frames(2);
	await rerender({ reason: 'Cancelled by its owner.' });

	await expect.poll(form).toBe('SPAN');
	expect(box().querySelector('button')).toBeNull();
});

test('the reason follows the width of the action beside it in a column of one size', async () => {
	await render(StatusBadgeHarness, {
		reason: maintenance,
		width: '300px',
		actionLabels: ['Retry', 'Retry from the install step']
	});
	await frames(3);
	expect(form(), 'beside a short label').toBe('SPAN');

	await page.getByRole('button', { name: 'Retry', exact: true }).click();
	await expect.poll(form, { message: 'beside a long label' }).toBe('BUTTON');

	await page.getByRole('button', { name: 'Retry from the install step', exact: true }).click();
	await expect.poll(form, { message: 'beside the short label again' }).toBe('SPAN');
});

test('on a coarse pointer, over a state that is a link, a cut reason leaves the whole link to it', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(StatusBadgeHarness, { reason: longReason, href: '#job-build' });
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	await expect.element(reasonButton(longReason)).toBeInTheDocument();
	const link = box().querySelector('a')!;
	const reason = reasonButton(longReason).element();
	link.scrollIntoView({ block: 'center' });
	const l = rect(link);
	const r = rect(reason);

	expect(
		link.contains(document.elementFromPoint((r.left + l.right) / 2, l.bottom - 1)),
		"1px inside the link's bottom edge"
	).toBe(true);
});

test('on a coarse pointer a reason that fits stays plain text, and one cut in a narrower box turns plain again when the width comes back', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(StatusBadgeHarness, { reason: maintenance, width: '320px' });
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	await frames(3);
	expect(form(), 'at rest').toBe('SPAN');

	resize('200px');
	await expect.poll(form, { message: 'in a 200px box' }).toBe('BUTTON');
	resize('320px');
	await expect.poll(form, { message: 'with the width back' }).toBe('SPAN');
});
