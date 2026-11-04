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
import { near, outline, rect, resolve, ringBox, settle, shownColors } from '../style.test.utils.js';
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

test("every tone is its tint with no edge or shadow, and a soft action is the tint stepped toward the tone's ink, with its label in the ink", async () => {
	await render(CalloutTones, { action: true });
	// Clear of every action, so none shows its hover fill.
	await commands.mouse({
		to: { selector: '[data-slot="callout"][data-tone="info"] >> nth=0', x: 0.01, y: 0.5 }
	});
	for (const tone of tones) {
		const root = callout(tone);
		const action = softAction(tone);
		await settle(action);
		const [tint, ink] =
			tone === 'neutral'
				? ['var(--palta-color-tone-neutral-tint)', 'var(--palta-color-content-primary)']
				: [`var(--palta-color-tone-${tone}-tint)`, `var(--palta-color-tone-${tone}-ink)`];
		const style = getComputedStyle(root);

		expect(style.backgroundColor, tone).toBe(resolve(tint, root));
		expect(shownColors(style.boxShadow), tone).toEqual([]);
		expect(getComputedStyle(action).backgroundColor, `${tone} action`).toBe(
			resolve(`color-mix(in oklab, ${tint}, ${ink} 10%)`, action)
		);
		expect(getComputedStyle(action).color, `${tone} action label`).toBe(resolve(ink, action));
	}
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

test('at 600px a one-line callout is 44px tall with or without its buttons, each 8px from the top and the bottom, and the last action or the Dismiss glyph as far from the end edge as the icon from the start', async () => {
	const { rerender } = await render(CalloutLayoutHarness, { width: 600, action: false });
	const measure = () => {
		const root = rect(slot('callout'));
		const buttons = [...slot('callout').querySelectorAll('button')].map(rect);
		const glyph = slot('callout').querySelector('[data-slot="callout-dismiss"] svg');
		const last = glyph ? rect(glyph) : buttons.at(-1);
		return {
			height: Math.round(root.height),
			insets: buttons.map((box) => [box.top - root.top, root.bottom - box.bottom].map(Math.round)),
			end: last ? Math.round(root.right - last.right) : null,
			start: Math.round(rect(slot('callout-icon')).left - root.left)
		};
	};
	for (const [action, dismiss, buttons] of [
		[false, false, 0],
		[true, false, 1],
		[false, true, 1],
		[true, true, 2]
	] as const) {
		await rerender({ action, dismiss });
		const measured = measure();
		expect(measured, `action ${action}, dismiss ${dismiss}`).toEqual({
			height: 44,
			insets: Array.from({ length: buttons }, () => [8, 8]),
			end: buttons ? measured.start : null,
			start: measured.start
		});
	}
});

test('an action that does not fit beside the text drops 8px under it at its start, 8px from the bottom, at 600px and 1100px', async () => {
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

	const dropped = { underText: 8, start: 0, bottom: 8, dismissTop: 8, dismissEnd: 8 };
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
	}).toEqual({ height: 80, firstTop: 18, starts: [0, 0] });
});

test('an action beside a body at 600px drops under it at 320px, where the text ends as far from the end edge as the icon starts from the start', async () => {
	const { rerender } = await render(CalloutLayoutHarness, { width: 600, body: medium });
	expect(rect(slot('callout-actions')).top).toBeLessThan(rect(slot('callout-body')).bottom);

	await rerender({ width: 320 });
	expect(rect(slot('callout-actions')).top).toBeGreaterThanOrEqual(
		rect(slot('callout-body')).bottom
	);
	const root = rect(slot('callout'));
	near(
		root.right - rect(slot('callout-text')).right,
		rect(slot('callout-icon')).left - root.left,
		'text end inset vs icon start inset'
	);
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

test('every focused button draws the focus ring 2px outside its box, and 4px of tint stays between the ring and the edge', async () => {
	const { rerender } = await render(CalloutLayoutHarness, {
		width: 600,
		second: 'Details',
		dismiss: true
	});
	const details = page.getByRole('button', { name: 'Details', exact: true });
	const expectRing = (node: Element, what: string) => {
		const root = rect(slot('callout'));
		const ring = ringBox(node);
		expect(outline(node), what).toEqual([
			'solid',
			'2px',
			'2px',
			resolve('var(--palta-color-focus)', node)
		]);
		expect(
			[ring.top - root.top, root.bottom - ring.bottom].map(Math.round),
			`${what}: tint above and below the ring`
		).toEqual([4, 4]);
	};

	for (const variant of ['primary', 'danger', 'soft'] as const) {
		await rerender({ variant });
		await tab(retry());
		expectRing(retry().element(), variant);
	}
	await userEvent.tab();
	await expect.element(details).toHaveFocus();
	expectRing(details.element(), 'second action');
	await userEvent.tab();
	await expect.element(dismiss()).toHaveFocus();
	expectRing(dismiss().element(), 'Dismiss');
	expect(ringBox(dismiss().element()).right).toBeCloseTo(rect(slot('callout')).right - 4, 0);
});

test('has no axe violations in every theme', async () => {
	await expectNoAxe(CalloutTones, [{}], { contrast: true });
});
