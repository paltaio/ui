import { createRawSnippet } from 'svelte';
import { expect, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	iconStatusDangerFill,
	iconStatusInfoFill,
	iconStatusSuccessFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { focus, markup, slot, tab } from '../shared.test.utils.js';
import { alpha, near, rect, resolve, settle, shownColors } from '../style.test.utils.js';
import Callout from './Callout.svelte';
import CalloutFocusHarness from './CalloutFocusHarness.test.svelte';
import CalloutLayoutHarness from './CalloutLayoutHarness.test.svelte';
import CalloutTones from './CalloutTones.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));
const button = (name: string) =>
	createRawSnippet(() => ({ render: () => `<button type="button">${name}</button>` }));
const dismiss = () => page.getByRole('button', { name: 'Dismiss', exact: true });
const field = (name: string) => page.getByRole('textbox', { name, exact: true });
const words = (node: Element) => node.textContent?.replace(/\s+/g, ' ').trim();
const retry = () => page.getByRole('button', { name: 'Retry now', exact: true });

const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
/** Fits on one line beside the action at 600px, and not at 320px. */
const medium = 'Requests to the engine resume at 2:05 PM today.';
/** Too long for one line beside the action at 600px. */
const long =
	'The hub lost its connection at 14:02. Sessions on build-01 are paused until it reconnects.';

async function pressDismiss() {
	(dismiss().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
}

test('no part has a role or a live attribute, and alert puts role="alert" on the root alone', async () => {
	const { container, rerender } = await render(Callout, {
		tone: 'danger',
		title: 'Message not sent',
		children: text('The connection closed before the server replied.'),
		actions: button('Try again'),
		onDismiss: () => {}
	});
	const announced = () =>
		[...container.querySelectorAll<HTMLElement>('[data-slot^="callout"]')]
			.filter((node) =>
				['role', 'aria-live', 'aria-atomic'].some((name) => node.hasAttribute(name))
			)
			.map((node) => node.dataset.slot);

	expect(announced()).toEqual([]);

	await rerender({ alert: true });
	expect(announced()).toEqual(['callout']);
	expect(slot('callout').getAttribute('role')).toBe('alert');
	expect(slot('callout').getAttribute('aria-live')).toBeNull();
	expect(slot('callout').getAttribute('aria-atomic')).toBeNull();
});

test('the tone word starts the title, which is a heading only with heading; neutral has no word, and without a title the word starts the body', async () => {
	const { rerender } = await render(Callout, {
		tone: 'warning',
		title: 'Rate limited',
		heading: 3,
		children: text('Requests resume at 2:05 PM.')
	});
	const heading = page.getByRole('heading', { level: 3, name: 'Warning: Rate limited' });

	await expect.element(heading).toBeInTheDocument();
	expect(slot('callout-icon').getAttribute('aria-hidden')).toBe('true');

	await rerender({ heading: undefined });
	expect(slot('callout-title').tagName).toBe('P');
	expect(words(slot('callout-title'))).toBe('Warning: Rate limited');

	await rerender({ tone: 'neutral' });
	expect(document.querySelector('[data-slot="callout-tone"]')).toBeNull();
	expect(words(slot('callout-title'))).toBe('Rate limited');

	await rerender({ tone: 'danger', title: undefined });
	expect(document.querySelector('[data-slot="callout-title"]')).toBeNull();
	expect(slot('callout-body').contains(slot('callout-tone'))).toBe(true);
	expect(words(slot('callout-body'))).toBe('Error: Requests resume at 2:05 PM.');
});

test('each tone shows its filled glyph, the danger glyph in the danger color, and icon={null} renders no icon', async () => {
	const { rerender } = await render(Callout, { title: 'Rate limited' });
	const glyph = () => slot('callout-icon').querySelector('svg');
	const shown: Record<string, string | undefined> = {};
	for (const tone of tones) {
		await rerender({ tone });
		shown[tone] = glyph()?.innerHTML;
	}

	expect(shown).toEqual({
		neutral: markup(iconStatusInfoFill),
		info: markup(iconStatusInfoFill),
		success: markup(iconStatusSuccessFill),
		warning: markup(iconStatusWarningFill),
		danger: markup(iconStatusDangerFill)
	});
	const danger = glyph();
	if (!danger) throw new Error('the icon part has no svg');
	expect(getComputedStyle(danger).color).toBe(resolve('var(--palta-color-status-danger)', danger));

	await rerender({ icon: null });
	expect(document.querySelector('[data-slot="callout-icon"]')).toBeNull();
});

/** The first callout of a tone in the page. */
function callout(tone: (typeof tones)[number]) {
	const node = document.querySelector<HTMLElement>(`[data-slot="callout"][data-tone="${tone}"]`);
	if (!node) throw new Error(`no ${tone} callout`);
	return node;
}

/** The soft action of the first callout of a tone in the page. */
function softAction(tone: (typeof tones)[number]) {
	const action = callout(tone).querySelector<HTMLElement>('[data-slot="callout-actions"] button');
	if (!action) throw new Error(`the ${tone} callout has no action`);
	return action;
}

test('in carbon every tone but danger has the neutral fill, and a soft action is opaque only on danger', async () => {
	await render(CalloutTones, { action: true });
	const fill = (tone: (typeof tones)[number]) => getComputedStyle(callout(tone)).backgroundColor;
	const soft = (tone: (typeof tones)[number]) =>
		alpha(getComputedStyle(softAction(tone)).backgroundColor);

	expect([fill('info'), fill('success'), fill('warning')]).toEqual(Array(3).fill(fill('neutral')));
	expect(fill('danger')).not.toBe(fill('neutral'));
	expect(soft('warning')).toBeLessThan(1);
	expect(soft('danger')).toBe(1);
});

test('in paper an info callout is the info tint with no edge or shadow, and a soft action on a danger callout takes the tint control fill', async () => {
	await render(CalloutTones, { theme: 'paper', action: true });
	const info = callout('info');
	const action = softAction('danger');
	// Clear of every action, so none shows its hover fill.
	await commands.mouse({
		to: { selector: '[data-slot="callout"][data-tone="info"] >> nth=0', x: 0.01, y: 0.5 }
	});
	await settle(action);

	const style = getComputedStyle(info);
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-tint-info)', info));
	expect(shownColors(style.boxShadow)).toEqual([]);
	expect(getComputedStyle(action).backgroundColor).toBe(
		resolve('var(--palta-color-tint-control)', action)
	);
});
test('onDismiss adds a Dismiss button described by the title, called once per click, and the callout stays', async () => {
	const onDismiss = vi.fn();
	const { rerender } = await render(Callout, {
		title: 'Get notified when a session needs you',
		children: text('Sessions that wait for you show in the sidebar.')
	});
	await expect.element(dismiss()).not.toBeInTheDocument();

	await rerender({ onDismiss });
	await expect
		.element(dismiss())
		.toHaveAccessibleDescription('Get notified when a session needs you');

	await dismiss().click();
	expect(onDismiss).toHaveBeenCalledTimes(1);
	expect(document.querySelector('[data-slot="callout"]')).not.toBeNull();
});

test('a dismiss moves focus to the next control after the callout before onDismiss runs', async () => {
	let focused: Element | null = null;
	await render(CalloutFocusHarness, {
		layout: 'after',
		onDismiss: () => (focused = document.activeElement)
	});

	await pressDismiss();
	expect(focused).toBe(field('After').element());
});

test('with nothing after the callout, a dismiss moves focus to the nearest control before it', async () => {
	await render(CalloutFocusHarness, { layout: 'before' });

	await pressDismiss();
	await expect.element(field('Before')).toHaveFocus();
});

test('when focusAfterDismiss returns a disabled field, a dismiss moves focus to the next control after the callout', async () => {
	await render(CalloutFocusHarness, {
		layout: 'between',
		focusAfterDismiss: () => field('Disabled').element() as HTMLElement
	});

	await pressDismiss();
	await expect.element(field('After')).toHaveFocus();
});

test('a click on Dismiss while focus is outside the callout leaves focus there and calls onDismiss', async () => {
	const onDismiss = vi.fn();
	await render(CalloutFocusHarness, { layout: 'between', onDismiss });
	focus(field('Before'));

	(dismiss().element() as HTMLElement).click();
	expect(document.activeElement).toBe(field('Before').element());
	expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('with no control around the callout, a dismiss moves focus to the ancestor with a tabindex', async () => {
	await render(CalloutFocusHarness, { layout: 'region' });

	await pressDismiss();
	await expect.element(page.getByTestId('region')).toHaveFocus();
});

test('in a dialog, a dismiss keeps focus in the dialog over a control after it', async () => {
	await render(CalloutFocusHarness, { layout: 'dialog' });

	await pressDismiss();
	await expect.element(page.getByRole('button', { name: 'Before', exact: true })).toHaveFocus();
});

test('a dismiss passes over a control with visibility: hidden', async () => {
	await render(CalloutFocusHarness, { layout: 'hidden' });

	await pressDismiss();
	await expect.element(field('After')).toHaveFocus();
});

test('a dismiss passes over an unchecked radio for the checked one in its group', async () => {
	await render(CalloutFocusHarness, { layout: 'radio' });

	await pressDismiss();
	await expect.element(page.getByRole('radio', { name: 'Team', exact: true })).toHaveFocus();
});

test('focusAfterDismiss={false} leaves focus on the dismiss button', async () => {
	await render(CalloutFocusHarness, { layout: 'after', focusAfterDismiss: false });

	await pressDismiss();
	await expect.element(dismiss()).toHaveFocus();
});

test('at 600px a one-line callout is 36px tall with or without its buttons, each 4px from the top and the bottom, and the last 4px from the end', async () => {
	const { rerender } = await render(CalloutLayoutHarness, { width: 600, action: false });
	const measure = () => {
		const root = rect(slot('callout'));
		const buttons = [...slot('callout').querySelectorAll('button')].map(rect);
		const last = buttons.at(-1);
		return {
			height: Math.round(root.height),
			insets: buttons.map((box) => [box.top - root.top, root.bottom - box.bottom].map(Math.round)),
			end: last ? Math.round(root.right - last.right) : null
		};
	};
	const measured = [measure()];
	await rerender({ action: true });
	measured.push(measure());
	await rerender({ action: false, dismiss: true });
	measured.push(measure());
	await rerender({ action: true });
	measured.push(measure());

	expect(measured).toEqual([
		{ height: 36, insets: [], end: null },
		{ height: 36, insets: [[4, 4]], end: 4 },
		{ height: 36, insets: [[4, 4]], end: 4 },
		{
			height: 36,
			insets: [
				[4, 4],
				[4, 4]
			],
			end: 4
		}
	]);
});

test('an action that does not fit beside the text drops 8px under it at its start, 4px from the bottom, at 600px and 1100px', async () => {
	const { rerender } = await render(CalloutLayoutHarness, {
		width: 600,
		body: long,
		dismiss: true
	});
	const measure = () => {
		const root = rect(slot('callout'));
		const text = rect(slot('callout-text'));
		const action = rect(retry().element());
		const close = rect(dismiss().element());
		return {
			underText: Math.round(action.top - text.bottom),
			start: Math.round(action.left - text.left),
			bottom: Math.round(root.bottom - action.bottom),
			dismissTop: Math.round(close.top - root.top),
			dismissEnd: Math.round(root.right - close.right)
		};
	};
	const narrow = measure();
	await rerender({ width: 1100, body: `${long} ${long}` });

	const dropped = { underText: 8, start: 0, bottom: 4, dismissTop: 4, dismissEnd: 4 };
	expect({ 600: narrow, 1100: measure() }).toEqual({ 600: dropped, 1100: dropped });
});

test('at 600px the body runs on from the title and wraps to the title start; at 320px it starts under the title', async () => {
	const { rerender } = await render(CalloutLayoutHarness, {
		width: 600,
		body: long,
		action: false
	});
	const title = slot('callout-title').getClientRects()[0];
	const lines = [...slot('callout-body').getClientRects()];

	near(lines[0].top, title.top, 'first body line top vs title top');
	expect(lines[0].left).toBeGreaterThanOrEqual(title.right);
	expect(lines.length).toBeGreaterThan(1);
	near(lines[1].left, title.left, 'second body line start vs title start');

	await rerender({ width: 320 });
	expect(rect(slot('callout-body')).top).toBeGreaterThanOrEqual(
		rect(slot('callout-title')).bottom - 0.5
	);
});

test('a body of two paragraphs starts on the line under the title and keeps the 18px line', async () => {
	await render(CalloutLayoutHarness, {
		width: 600,
		paragraphs: ['The hub lost its connection at 14:02.', 'Sessions on it are paused.'],
		action: false
	});
	const text = rect(slot('callout-text'));
	const title = rect(slot('callout-title'));
	const paragraphs = [...slot('callout-body').querySelectorAll('p')].map(rect);

	expect({
		height: Math.round(rect(slot('callout')).height),
		firstTop: Math.round(paragraphs[0].top - text.top),
		starts: paragraphs.map((box) => Math.round(box.left - title.left))
	}).toEqual({ height: 72, firstTop: 18, starts: [0, 0] });
});

test('an action beside a body at 600px drops under it at 320px, where the text ends 12px from the callout edge', async () => {
	const { rerender } = await render(CalloutLayoutHarness, { width: 600, body: medium });
	expect(rect(slot('callout-actions')).top).toBeLessThan(rect(slot('callout-body')).bottom);

	await rerender({ width: 320 });
	expect(rect(slot('callout-actions')).top).toBeGreaterThanOrEqual(
		rect(slot('callout-body')).bottom
	);
	near(rect(slot('callout')).right - rect(slot('callout-text')).right, 12, 'text end inset');
});

test('at 320px two actions wider than the line wrap inside the callout, the second under the first', async () => {
	await render(CalloutLayoutHarness, {
		width: 320,
		second: 'Open notification settings on this device'
	});
	const root = rect(slot('callout'));
	const [first, second] = [
		retry(),
		page.getByRole('button', { name: 'Open notification settings on this device' })
	].map((locator) => rect(locator.element()));

	expect([first, second].every((box) => box.left >= root.left && box.right <= root.right)).toBe(
		true
	);
	expect(second.top).toBeGreaterThanOrEqual(first.bottom);
});

test('in a 400px flex column that centers its children, the callout is 400px wide', async () => {
	await render(CalloutLayoutHarness, { width: 400, center: true });

	expect(rect(slot('callout')).width).toBe(400);
});

test('a 60-character unbroken word wraps inside a 240px callout', async () => {
	const word = 'a1b2c3d4e5'.repeat(6);
	await render(Callout, { title: word, children: text(word), style: 'inline-size: 240px' });
	const root = slot('callout');

	expect(root.scrollWidth).toBe(root.clientWidth);
});

test('a focused primary or danger action has its text color as the ring, and a soft action and Dismiss the focus color', async () => {
	const { rerender } = await render(CalloutLayoutHarness, {
		width: 600,
		second: 'Details',
		dismiss: true
	});
	const ring = (node: Element) => getComputedStyle(node).outlineColor;

	for (const variant of ['primary', 'danger'] as const) {
		await rerender({ variant });
		await tab(retry());
		expect(ring(retry().element()), variant).toBe(getComputedStyle(retry().element()).color);
	}

	const details = page.getByRole('button', { name: 'Details', exact: true });
	await userEvent.tab();
	await expect.element(details).toHaveFocus();
	expect(ring(details.element()), 'soft').toBe(
		resolve('var(--palta-color-focus)', details.element())
	);
	await userEvent.tab();
	await expect.element(dismiss()).toHaveFocus();
	expect(ring(dismiss().element()), 'Dismiss').toBe(
		resolve('var(--palta-color-focus)', dismiss().element())
	);
});

test('has no axe violations in every theme', async () => {
	await expectNoAxe(CalloutTones, [{}], { contrast: true });
});
