import { createRawSnippet } from 'svelte';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { focus, slot } from '../shared.test.utils.js';
import { near, rect, resolve } from '../style.test.utils.js';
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

test('the icon takes the tone color, and icon={null} renders no icon', async () => {
	const { rerender } = await render(Callout, { tone: 'danger', title: 'Message not sent' });
	const glyph = slot('callout-icon').querySelector('svg');
	if (!glyph) throw new Error('the icon part has no svg');

	expect(getComputedStyle(glyph).color).toBe(resolve('var(--palta-color-status-danger)', glyph));

	await rerender({ icon: null });
	expect(document.querySelector('[data-slot="callout-icon"]')).toBeNull();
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

test('at 600px the actions trail the text, level with the dismiss button', async () => {
	await render(CalloutLayoutHarness, { width: 600, dismiss: true });
	const action = page.getByRole('button', { name: 'Retry now', exact: true }).element();

	expect(rect(slot('callout-actions')).top).toBeLessThan(rect(slot('callout-body')).bottom);
	near(rect(action).top, rect(dismiss().element()).top, 'action top vs dismiss top');
});

test('at 320px the actions drop under the text, which ends 12px from the callout edge', async () => {
	await render(CalloutLayoutHarness, { width: 320 });

	expect(rect(slot('callout-actions')).top).toBeGreaterThanOrEqual(
		rect(slot('callout-body')).bottom
	);
	near(rect(slot('callout')).right - rect(slot('callout-text')).right, 12, 'text end inset');
});

test('at 320px in a dismissible callout, the actions drop under the body', async () => {
	await render(CalloutLayoutHarness, { width: 320, dismiss: true });

	expect(rect(slot('callout-actions')).top).toBeGreaterThanOrEqual(
		rect(slot('callout-body')).bottom
	);
});

test('a dismiss button leaves the height of a one-line callout unchanged, with or without an action', async () => {
	const height = () => rect(slot('callout')).height;
	const { rerender } = await render(CalloutLayoutHarness, {
		width: 600,
		body: false,
		action: false
	});
	const titleOnly = height();
	await rerender({ dismiss: true });
	const titleOnlyDismissible = height();
	await rerender({ action: true, dismiss: false });
	const withAction = height();
	await rerender({ dismiss: true });
	const withActionDismissible = height();

	expect([titleOnlyDismissible, withActionDismissible]).toEqual([
		expect.closeTo(titleOnly, 0),
		expect.closeTo(withAction, 0)
	]);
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

test('has no axe violations in both themes', async () => {
	await expectNoAxe(CalloutTones, [{}], { contrast: true });
});
