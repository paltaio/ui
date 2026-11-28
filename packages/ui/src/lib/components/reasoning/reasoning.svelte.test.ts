import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames, slot, tab } from '../shared.test.utils.js';
import { forcedColors, line, lines, rect, resolve, ringBox } from '../style.test.utils.js';
import ReasoningHarness from './ReasoningHarness.test.svelte';

/** Whole seconds with the long unit name, as the label shows a duration under a minute. */
const seconds = (value: number, locale = 'en') =>
	new Intl.NumberFormat(locale, { style: 'unit', unit: 'second', unitDisplay: 'long' }).format(
		value
	);

const root = () => page.getByTestId('root');
const trigger = () => page.getByTestId('trigger');
const content = () => page.getByTestId('content');
const link = () => page.getByRole('link', { name: 'the migration guide', exact: true });
const state = () => page.getByTestId('state');
const named = (name: string) => page.getByRole('button', { name, exact: true });

/** `aria-expanded` as it is now, with no retry, so a late open or close fails. */
const expanded = () => trigger().element().getAttribute('aria-expanded');

/** The CSS animations running in the trigger. */
const pulses = () =>
	trigger()
		.element()
		.getAnimations({ subtree: true })
		.filter((animation) => animation instanceof CSSAnimation && animation.playState === 'running');

test('the label says it is thinking, how long it thought, or that it is reasoning; children replace it', async () => {
	const { rerender } = await render(ReasoningHarness, { streaming: true, duration: 12_400 });

	await expect.element(named('Thinking')).toBeInTheDocument();
	expect(trigger().element().tagName).toBe('BUTTON');
	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);

	await rerender({ streaming: false });
	await expect.element(named(`Thought for ${seconds(12)}`)).toBeInTheDocument();

	await rerender({ duration: undefined });
	await expect.element(named('Reasoning')).toBeInTheDocument();

	expect(seconds(12, 'de')).not.toBe(seconds(12));
	await rerender({ duration: 12_400, locale: 'de' });
	await expect.element(named(`Thought for ${seconds(12, 'de')}`)).toBeInTheDocument();

	const label = 'Planned the migration in three steps';
	await rerender({ label });
	await expect.element(named(label)).toBeInTheDocument();
	await rerender({ streaming: true });
	await expect.element(root()).toHaveAttribute('data-streaming');
	await expect.element(named(label)).toBeInTheDocument();
});

test('the label pulses only while streaming, and rests at the secondary color under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	const { rerender } = await render(ReasoningHarness, { streaming: true });
	const label = slot('reasoning-label');
	const secondary = resolve('var(--palta-color-content-secondary)', label);

	await expect.poll(() => pulses().length, { message: 'streaming' }).toBeGreaterThan(0);

	await rerender({ streaming: false });
	await expect.poll(() => pulses().length, { message: 'done' }).toBe(0);

	await rerender({ streaming: true, rm: true });
	await expect.element(root()).toHaveAttribute('data-streaming');
	expect(pulses(), 'under data-rm').toEqual([]);
	expect(getComputedStyle(label).color, 'under data-rm').toBe(secondary);

	await commands.emulateReducedMotion(true);
	await rerender({ rm: false });
	expect(pulses(), 'under prefers-reduced-motion').toEqual([]);
	expect(getComputedStyle(label).color, 'under prefers-reduced-motion').toBe(secondary);
});

test('mounted streaming, it is open without animating, and closes at once when the stream ends', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ReasoningHarness, { streaming: true, onOpenChange });

	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
	await expect.element(root()).toHaveAttribute('data-state', 'open');
	expect(content().element().hasAttribute('data-animating')).toBe(false);
	expect(content().element().getAnimations({ subtree: true })).toEqual([]);
	expect(onOpenChange).not.toHaveBeenCalled();

	await rerender({ streaming: false, duration: 2_000 });
	expect(expanded(), 'closed in the same update').toBe('false');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	await expect.element(root()).toHaveAttribute('data-state', 'closed');
	await expect.element(root()).not.toHaveAttribute('data-streaming');
	await expect.element(content()).not.toBeVisible();
});

test('mounted finished, it is closed, unless the app passes open', async () => {
	const { unmount } = await render(ReasoningHarness, { duration: 2_000 });
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(content()).not.toBeVisible();
	unmount();

	await render(ReasoningHarness, { duration: 2_000, binding: 'state', open: true });
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
});

test('the focus ring of the trigger stays off the open content below it', async () => {
	await render(ReasoningHarness, { duration: 2_000, binding: 'state', open: true });
	await expect.element(content()).toBeVisible();

	await tab(trigger());
	expect(trigger().element().matches(':focus-visible')).toBe(true);
	expect(ringBox(trigger().element()).bottom).toBeLessThanOrEqual(rect(content().element()).top);
});

test('a stream that starts opens the block and its end closes it, each reported and written to a bound open', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ReasoningHarness, { binding: 'state', onOpenChange });
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');

	await rerender({ streaming: true });
	expect(expanded(), 'open in the same update').toBe('true');
	expect(onOpenChange).toHaveBeenLastCalledWith(true);
	await expect.element(state()).toHaveTextContent('Open');
	await expect.element(content()).toBeVisible();

	await rerender({ streaming: false });
	expect(expanded(), 'closed in the same update').toBe('false');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	expect(onOpenChange).toHaveBeenCalledTimes(2);
	await expect.element(state()).toHaveTextContent('Closed');
});

test('a binding that refuses the change keeps the block closed when a stream starts', async () => {
	const { rerender } = await render(ReasoningHarness, { binding: 'refuse' });

	await rerender({ streaming: true });
	await expect.element(root()).toHaveAttribute('data-streaming');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(content()).not.toBeVisible();
});

test('focus inside the content keeps it open when the stream ends', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ReasoningHarness, { streaming: true, onOpenChange });
	(link().element() as HTMLElement).focus();
	await expect.element(link()).toHaveFocus();

	await rerender({ streaming: false, duration: 2_000 });
	await expect.element(named(`Thought for ${seconds(2)}`)).toBeInTheDocument();
	expect(expanded()).toBe('true');
	await expect.element(link()).toHaveFocus();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('focus on the trigger does not keep it open when the stream ends', async () => {
	const { rerender } = await render(ReasoningHarness, { streaming: true });
	(trigger().element() as HTMLElement).focus();

	await rerender({ streaming: false });
	expect(expanded()).toBe('false');
	await expect.element(trigger()).toHaveFocus();
});

test('a reader who closes it while it streams keeps it closed through that stream and the next', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ReasoningHarness, { streaming: true, onOpenChange });

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await frames(2);
	expect(expanded(), 'still streaming').toBe('false');

	await rerender({ streaming: false });
	await rerender({ streaming: true });
	expect(expanded(), 'the next stream').toBe('false');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('a reader who opens it by page search after it closed on its own keeps it open when the next stream ends', async () => {
	const { rerender } = await render(ReasoningHarness, { streaming: true });
	await rerender({ streaming: false });
	expect(expanded()).toBe('false');

	content()
		.element()
		.dispatchEvent(new Event('beforematch', { bubbles: true }));
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');

	await rerender({ streaming: true });
	await rerender({ streaming: false });
	expect(expanded()).toBe('true');
});

test('with auto off, a stream neither opens nor closes it', async () => {
	const onOpenChange = vi.fn();
	const { rerender, unmount } = await render(ReasoningHarness, {
		streaming: true,
		auto: false,
		onOpenChange
	});
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await rerender({ streaming: false });
	await rerender({ streaming: true });
	expect(expanded(), 'a stream starts').toBe('false');
	expect(onOpenChange).not.toHaveBeenCalled();
	unmount();

	const { rerender: again } = await render(ReasoningHarness, {
		streaming: true,
		auto: false,
		binding: 'state',
		open: true
	});
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await again({ streaming: false });
	expect(expanded(), 'the stream ends').toBe('true');
});

test('no part is a live region or busy, streaming or done', async () => {
	const { rerender } = await render(ReasoningHarness, { streaming: true });
	const announcing = () => {
		const node = root().element();
		return [node, ...node.querySelectorAll('*')].filter((el) =>
			el.matches('[aria-busy], [aria-live], [role="status"], [role="alert"], [role="log"]')
		);
	};

	await expect.element(content()).toBeVisible();
	expect(announcing(), 'streaming').toEqual([]);
	await rerender({ streaming: false, duration: 2_000 });
	await expect.element(root()).not.toHaveAttribute('data-streaming');
	expect(announcing(), 'done').toEqual([]);
});

test('in forced colors a hovered trigger has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ReasoningHarness);

	await userEvent.hover(trigger());
	expect(trigger().element().matches(':hover')).toBe(true);
	expect(lines(trigger().element())).toContainEqual(line(system('Highlight')));
});
