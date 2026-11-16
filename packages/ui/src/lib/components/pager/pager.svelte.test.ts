import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { focus } from '../shared.test.utils.js';
import { computed, near, rect } from '../style.test.utils.js';
import PagerHarness from './PagerHarness.test.svelte';

type Props = ComponentProps<typeof PagerHarness>;

const label = 'Pages of hosts';
const noop = () => {};
const show = (props: Props = {}) => render(PagerHarness, { label, ...props });

const group = (name = label) => page.getByRole('group', { name, exact: true });
const next = () => page.getByRole('button', { name: 'Next page', exact: true });
const first = () => page.getByRole('button', { name: 'First page', exact: true });
const more = () => page.getByRole('button', { name: 'Show more', exact: true });
const status = () => page.getByRole('status');
const column = () => page.getByTestId('column').element();

/**
 * Each button in the group, in order, as its `data-slot` and whether it can be pressed: a
 * disabled button that stays focusable has `aria-disabled="true"` and no native `disabled`.
 */
const buttons = () =>
	[...document.querySelectorAll('[data-slot="pager"] > button')].map((node) => [
		node.getAttribute('data-slot'),
		node.hasAttribute('disabled')
			? 'native disabled'
			: node.getAttribute('aria-disabled') === 'true'
				? 'disabled'
				: 'enabled'
	]);

/** The text node the status region reads, ignoring the empty nodes around it. */
const statusText = () =>
	[...status().element().childNodes].find(
		(node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()
	);

async function enter(button: Locator) {
	focus(button);
	await userEvent.keyboard('{Enter}');
}

/** Fails unless the button can be pressed: no native `disabled` and no `aria-disabled`. */
async function expectEnabled(button: Locator) {
	await expect.element(button).toBeEnabled();
	await expect.element(button).not.toHaveAttribute('aria-disabled');
}

test('replace renders Next, and First while onFirst is set, Next first, each disabled but focusable while it has nowhere to go', async () => {
	const { rerender } = await show({ onFirst: noop });
	expect(buttons()).toEqual([
		['pager-next', 'disabled'],
		['pager-first', 'disabled']
	]);

	await rerender({ hasNext: true });
	expect(buttons()).toEqual([
		['pager-next', 'enabled'],
		['pager-first', 'disabled']
	]);

	await rerender({ hasFirst: true });
	expect(buttons()).toEqual([
		['pager-next', 'enabled'],
		['pager-first', 'enabled']
	]);

	await rerender({ hasNext: false });
	expect(buttons()).toEqual([
		['pager-next', 'disabled'],
		['pager-first', 'enabled']
	]);

	await rerender({ hasFirst: false, onFirst: undefined });
	expect(buttons()).toEqual([['pager-next', 'disabled']]);
});

test('append renders Show more, disabled but focusable while there is no next page', async () => {
	const { rerender } = await show({ mode: 'append', hasNext: true });
	expect(buttons()).toEqual([['pager-more', 'enabled']]);

	await rerender({ hasNext: false });
	expect(buttons()).toEqual([['pager-more', 'disabled']]);
});

test('the group is named by aria-label or aria-labelledby, and the button texts come from Config', async () => {
	let screen = await show({ hasNext: true });
	await expect.element(group()).toBeInTheDocument();
	await screen.unmount();

	screen = await show({ label: undefined, labelledby: 'pager-title', hasNext: true });
	await expect.element(group('Hosts')).toBeInTheDocument();
	await screen.unmount();

	screen = await show({
		hasNext: true,
		hasFirst: true,
		onFirst: noop,
		messages: { pagerNext: 'Página siguiente', pagerFirst: 'Primera página' }
	});
	await expect
		.element(page.getByRole('button', { name: 'Página siguiente', exact: true }))
		.toBeInTheDocument();
	await expect
		.element(page.getByRole('button', { name: 'Primera página', exact: true }))
		.toBeInTheDocument();
	await screen.unmount();

	await show({ mode: 'append', hasNext: true, messages: { pagerMore: 'Mostrar más' } });
	await expect
		.element(page.getByRole('button', { name: 'Mostrar más', exact: true }))
		.toBeInTheDocument();
});

test('warns in development while the group has no name', async () => {
	const warning = 'Pager: the group needs aria-label or aria-labelledby';
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => warn.mockRestore());

	const { rerender } = await show({ hasNext: true });
	expect(warn).not.toHaveBeenCalled();

	await rerender({ label: undefined });
	expect(warn).toHaveBeenCalledWith(warning);

	warn.mockClear();
	await rerender({ labelledby: 'pager-title' });
	expect(warn).not.toHaveBeenCalled();
});

test('a press calls its handler once, and a press on the loading button or on a disabled one calls nothing', async () => {
	const onNext = vi.fn();
	const onFirst = vi.fn();
	const { rerender } = await show({ hasNext: true, hasFirst: true, onNext, onFirst });

	await first().click();
	expect(onFirst).toHaveBeenCalledOnce();
	expect(onNext).not.toHaveBeenCalled();

	await next().click();
	expect(onNext).toHaveBeenCalledOnce();
	expect(onFirst).toHaveBeenCalledOnce();

	await rerender({ loading: true });
	await expect.element(next()).toHaveAttribute('aria-busy', 'true');
	await next().dblClick();
	expect(onNext).toHaveBeenCalledOnce();

	await rerender({ loading: false, hasNext: false, hasFirst: false });
	for (const button of [next(), first()]) {
		await expect.element(button).toHaveAttribute('aria-disabled', 'true');
		await button.click({ force: true });
		await enter(button);
	}
	expect(onNext).toHaveBeenCalledOnce();
	expect(onFirst).toHaveBeenCalledOnce();
});

test('loading marks the button pressed last, Next or Show more before any press, and leaves the other button as it was', async () => {
	const { component, rerender, unmount } = await show({
		hasNext: true,
		hasFirst: true,
		onFirst: noop,
		loading: true
	});
	await expect.element(next()).toHaveAttribute('aria-busy', 'true');
	await expect.element(first()).not.toHaveAttribute('aria-busy');
	await expectEnabled(first());

	await rerender({ loading: false });
	await first().click();
	await rerender({ loading: true });
	await expect.element(first()).toHaveAttribute('aria-busy', 'true');
	await expect.element(next()).not.toHaveAttribute('aria-busy');
	await expectEnabled(next());

	// First, pressed last, is no longer rendered, so no button is busy.
	await rerender({ loading: false });
	component.dropFirst();
	await rerender({ loading: true });
	await expect.element(next()).not.toHaveAttribute('aria-busy');
	await unmount();

	await show({ mode: 'append', hasNext: true, loading: true });
	await expect.element(more()).toHaveAttribute('aria-busy', 'true');
});

test('the status shows its text, is empty while loading, and reads it in a new text node after each load', async () => {
	const { component, rerender } = await show({ hasNext: true, status: 'Rows 1 to 5' });
	await expect.element(status()).toHaveTextContent('Rows 1 to 5');
	const before = statusText();

	await rerender({ loading: true });
	expect(status().element().textContent?.trim()).toBe('');

	await rerender({ loading: false });
	await expect.element(status()).toHaveTextContent('Rows 1 to 5');
	expect(statusText()).not.toBe(before);

	component.setStatus('Rows 6 to 10');
	await expect.element(status()).toHaveTextContent('Rows 6 to 10');

	// Without a load, a change to the buttons does not make the region read again.
	const kept = statusText();
	await rerender({ hasFirst: true, onFirst: noop });
	await expectEnabled(first());
	expect(statusText()).toBe(kept);
});

test('the buttons are sm Buttons in a start-aligned row with the space-2 gap, and wrap in a narrow column', async () => {
	const { rerender } = await show({ hasNext: true, hasFirst: true, onFirst: noop });
	const height = Number.parseFloat(
		computed('block-size', 'var(--palta-control-sm)', next().element())
	);
	/** The two buttons' boxes, the one at the inline start first. */
	const boxes = () =>
		[rect(next().element()), rect(first().element())].sort((a, b) => a.left - b.left);
	let [head, tail] = boxes();

	expect([head.height, tail.height]).toEqual([height, height]);
	near(head.left, rect(column()).left, 'the row starts at the column start', 0.5);
	near(tail.top, head.top, 'both buttons in one row', 0.5);
	near(
		tail.left - head.right,
		Number.parseFloat(computed('inline-size', 'var(--palta-space-2)', column())),
		'the gap',
		0.5
	);

	await rerender({ width: '120px' });
	[head, tail] = boxes();
	expect(Math.abs(tail.top - head.top)).toBeGreaterThanOrEqual(height);
	near(tail.left, rect(column()).left, 'each row starts at the column start', 0.5);
});

test('the status is the first child of the group and takes no room in it, with and without text', async () => {
	const { component } = await show({ hasNext: true, hasFirst: true, onFirst: noop });
	const box = group().element();
	expect(box.firstElementChild, 'the status comes first in the group').toBe(status().element());

	/** Fails unless the group's start, top and height are those of its buttons. */
	const expectButtonsBox = (what: string) => {
		const [head, tail] = [rect(next().element()), rect(first().element())];
		near(
			rect(box).left,
			Math.min(head.left, tail.left),
			`${what}: the group starts at a button`,
			0.5
		);
		near(rect(box).top, head.top, `${what}: the group's top`, 0.5);
		near(rect(box).height, head.height, `${what}: the group's height`, 0.5);
	};
	expectButtonsBox('without text');

	component.setStatus('Rows 1 to 5');
	await expect.element(status()).toHaveTextContent('Rows 1 to 5');
	expectButtonsBox('with text');
});

test('has no axe violations in any theme, in every state', async () => {
	await expectNoAxe(PagerHarness, [
		{ label, onFirst: noop },
		{ label, hasNext: true, onFirst: noop },
		{ label, hasNext: true, hasFirst: true, onFirst: noop },
		{ label, hasFirst: true, onFirst: noop },
		{ label, hasNext: true, onFirst: noop, loading: true },
		{ label, hasNext: true, hasFirst: true, onFirst: noop, loading: true },
		{ label, mode: 'append', hasNext: true },
		{ label, mode: 'append', hasNext: true, loading: true },
		{ label, mode: 'append', status: '2 more loaded' }
	]);
});
