import axe from 'axe-core';
import { flushSync } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { frame, hoverStart, start, wait } from '../shared.test.utils.js';
import { forcedColors, line, outline } from '../style.test.utils.js';
import TooltipHarness from './TooltipHarness.test.svelte';
import { button, settled, tab, tooltip } from './tooltip.test.utils.js';

// Parks the mouse away from the triggers, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	await hoverStart();
});

/** Fakes the timers behind the delays, so a test steps through a delay instead of waiting. */
const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

test('keyboard focus opens the tooltip, which describes the trigger', async () => {
	await render(TooltipHarness);
	await tab();
	const trigger = button('Edit');

	await expect.element(trigger).toHaveFocus();
	await expect.element(tooltip()).toBeVisible();
	const content = tooltip().element();
	expect(content.id).not.toBe('');
	expect(content.parentElement).toBe(document.body);
	expect(content.dataset.slot).toBe('tooltip-content');
	expect(content.dataset.state).toBe('open');
	expect(['top', 'right', 'bottom', 'left']).toContain(content.dataset.side);
	await expect.element(trigger).toHaveAttribute('aria-describedby', content.id);
	await expect.element(trigger).toHaveAttribute('data-state', 'open');
	await expect.element(trigger).toHaveAccessibleName('Edit');
	await expect.element(trigger).toHaveAccessibleDescription('Edit the file E');
});

test('a closed tooltip renders nothing and describes nothing', async () => {
	await render(TooltipHarness);

	expect(tooltip().query()).toBeNull();
	await expect.element(button('Edit')).not.toHaveAttribute('aria-describedby');
	await expect.element(button('Edit')).toHaveAttribute('data-state', 'closed');
});

test('hover opens the tooltip after the delay', async () => {
	await render(TooltipHarness, { delayDuration: 500 });
	fakeTimers();
	await button('Edit').hover();

	vi.advanceTimersByTime(499);
	flushSync();
	expect(tooltip().query()).toBeNull();
	vi.advanceTimersByTime(1);
	await expect.element(tooltip()).toBeVisible();
});

test('moving to another trigger opens its tooltip without the delay', async () => {
	await render(TooltipHarness, { delayDuration: 1000 });
	fakeTimers();
	await button('Edit').hover();
	vi.advanceTimersByTime(1000);
	await expect.element(tooltip('Edit the file')).toBeVisible();

	await button('Close').hover();
	await expect.element(tooltip('Close')).toBeVisible();
	await expect.element(tooltip('Edit the file')).not.toBeInTheDocument();
});

test('closes when the pointer leaves the trigger', async () => {
	await render(TooltipHarness);
	await button('Edit').hover();
	await expect.element(tooltip()).toBeVisible();

	await page.getByText('Outside').hover();
	await expect.element(tooltip()).not.toBeInTheDocument();
	await expect.element(button('Edit')).not.toHaveAttribute('aria-describedby');
});

test('stays open while the pointer is over the content', async () => {
	await render(TooltipHarness);
	await button('Edit').hover();
	await expect.element(tooltip()).toBeVisible();

	fakeTimers();
	await tooltip().hover();
	vi.runAllTimers();
	flushSync();
	expect(tooltip().element().getAttribute('data-state')).toBe('open');
});

test('Escape closes the tooltip and keeps focus on the trigger', async () => {
	await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await expect.element(tooltip()).not.toBeInTheDocument();
	await expect.element(button('Edit')).toHaveFocus();
});

test('blur closes the tooltip', async () => {
	await render(TooltipHarness);
	await tab();
	await expect.element(tooltip('Edit the file')).toBeVisible();

	await tab();
	await expect.element(button('Close')).toHaveFocus();
	await expect.element(tooltip('Edit the file')).not.toBeInTheDocument();
	await expect.element(tooltip('Close')).toBeVisible();
});

test('pressing the trigger closes the tooltip, and focus from the press opens nothing', async () => {
	await render(TooltipHarness);
	await button('Edit').hover();
	await expect.element(tooltip()).toBeVisible();

	await button('Edit').click();
	await expect.element(button('Edit')).toHaveFocus();
	await expect.element(tooltip()).not.toBeInTheDocument();
	await wait(100);
	expect(tooltip().query()).toBeNull();
});

test('focus moved by a script opens nothing until a key is pressed on the trigger', async () => {
	await render(TooltipHarness);
	(button('Edit').element() as HTMLElement).focus();
	await expect.element(button('Edit')).toHaveFocus();
	await wait(100);
	expect(tooltip().query()).toBeNull();

	await userEvent.keyboard('{Shift}');
	await expect.element(tooltip()).toBeVisible();
});

test('activating the trigger from the keyboard closes the tooltip', async () => {
	await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeVisible();

	await userEvent.keyboard('{Enter}');
	await expect.element(tooltip()).not.toBeInTheDocument();
});

test('touch opens nothing, a mouse pointer does', async () => {
	await render(TooltipHarness);
	const trigger = button('Edit').element() as HTMLElement;

	trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
	trigger.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
	trigger.focus();
	trigger.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
	await wait(100);
	expect(tooltip().query()).toBeNull();

	trigger.blur();
	trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
	await expect.element(tooltip()).toBeVisible();
});

test('a tooltip that repeats the trigger name does not describe the trigger', async () => {
	await render(TooltipHarness);
	await tab();
	await tab();

	await expect.element(tooltip('Close')).toBeVisible();
	await expect.element(button('Close')).toHaveAccessibleName('Close');
	await expect.element(button('Close')).not.toHaveAttribute('aria-describedby');
});

test('the default trigger is a button named by its children', async () => {
	await render(TooltipHarness);
	const trigger = button('Plain');

	await expect.element(trigger).toHaveAttribute('type', 'button');
	await expect.element(trigger).toHaveAttribute('data-slot', 'tooltip-trigger');
	trigger.element().dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
	await expect.element(trigger).toHaveAccessibleDescription('Opens the plain view');
});

test('open is bindable and closing reports the change', async () => {
	const onOpenChange = vi.fn();
	await render(TooltipHarness, { open: true, onOpenChange });

	await expect.element(tooltip()).toBeVisible();
	expect(onOpenChange).not.toHaveBeenCalled();
	await userEvent.keyboard('{Escape}');
	await expect.element(tooltip()).not.toBeInTheDocument();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('the Escape that ends an input method composition in a field leaves the tooltip open', async () => {
	const onOpenChange = vi.fn();
	await render(TooltipHarness, { open: true, onOpenChange });
	await expect.element(tooltip()).toBeVisible();
	(start().element() as HTMLElement).focus();

	for (const as of ['safari', 'composing'] as const) {
		const event = composingKeydown(start().element(), 'Escape', as);
		expect.soft(event.defaultPrevented, as).toBe(false);
	}
	await frame();
	await expect.element(tooltip()).toBeVisible();
	expect(onOpenChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Escape}');
	await expect.element(tooltip()).not.toBeInTheDocument();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('places the content on the requested side, and flips it when there is no room', async () => {
	const { rerender } = await render(TooltipHarness, { side: 'bottom' });
	await tab();
	const content = tooltip();
	const rect = () => content.element().getBoundingClientRect();
	const trigger = button('Edit').element().getBoundingClientRect();

	await expect.element(content).toHaveAttribute('data-side', 'bottom');
	await settled(content.element());
	expect(rect().top).toBeGreaterThanOrEqual(trigger.bottom);

	// Left of the trigger there is less room than the content needs.
	await rerender({ side: 'left' });
	await expect.element(content).toHaveAttribute('data-side', 'right');
	await settled(content.element());
	expect(rect().left).toBeGreaterThanOrEqual(trigger.right);
});

test('start alignment follows the Config direction', async () => {
	const { rerender } = await render(TooltipHarness, { side: 'bottom', align: 'start' });
	await tab();
	const content = tooltip();
	await expect.element(content).toHaveAttribute('data-align', 'start');
	await settled(content.element());
	const edge = (side: 'left' | 'right') => ({
		content: content.element().getBoundingClientRect()[side],
		trigger: button('Edit').element().getBoundingClientRect()[side]
	});
	expect(edge('left').content).toBeCloseTo(edge('left').trigger, 0);

	await rerender({ dir: 'rtl' });
	await expect.poll(() => edge('right').content).toBeCloseTo(edge('right').trigger, 0);
});

test('long text wraps at the maximum width', async () => {
	await render(TooltipHarness, { open: true });
	const content = tooltip().element() as HTMLElement;
	await settled(content);
	const line = content.getBoundingClientRect().height;

	content.firstChild!.textContent = 'Edit the file in place. '.repeat(8);
	const max = parseFloat(getComputedStyle(content).getPropertyValue('--palta-measure-tooltip'));
	expect(content.getBoundingClientRect().width).toBeLessThanOrEqual(max);
	expect(content.getBoundingClientRect().height).toBeGreaterThan(line * 2);
});

test('under reduced motion a close hides the content at once, and it leaves the DOM within two frames', async () => {
	const html = document.documentElement;
	html.toggleAttribute('data-rm', true);
	onTestFinished(() => html.removeAttribute('data-rm'));
	await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeVisible();
	const content = tooltip().element() as HTMLElement;
	expect(content.getAnimations()).toEqual([]);

	await userEvent.keyboard('{Escape}');
	expect(content.getAttribute('data-state')).toBe('closed');
	// A frame can pass before the key press returns, and the content can be gone already.
	if (content.isConnected) {
		expect(getComputedStyle(content).opacity).toBe('0');
		expect(getComputedStyle(content).pointerEvents).toBe('none');
	}
	await frame();
	await frame();
	expect(content.isConnected).toBe(false);
});

test('a key cap in the content keeps the height of a line', async () => {
	await render(TooltipHarness);
	await tab();
	const withKey = tooltip('Edit the file');
	await expect.element(withKey).toBeVisible();
	await settled(withKey.element());
	const height = withKey.element().getBoundingClientRect().height;

	await tab();
	const plain = tooltip('Close');
	await expect.element(plain).toBeVisible();
	await settled(plain.element());
	expect(plain.element().getBoundingClientRect().height).toBe(height);
});

test('unmounting removes the content and every listener it added', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
	const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
	const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
	const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
	const { unmount } = await render(TooltipHarness);
	const before = add.mock.calls.length;

	await tab();
	await expect.element(tooltip()).toBeVisible();
	const added = add.mock.calls.slice(before).map(([type, listener], index) => ({
		target: add.mock.contexts[before + index],
		type,
		listener
	}));
	expect(added.length).toBeGreaterThan(0);
	expect(observe).toHaveBeenCalled();

	await unmount();
	expect(document.querySelector('[role="tooltip"]')).toBeNull();
	const removed = remove.mock.calls.map(([type, listener], index) => ({
		target: remove.mock.contexts[index],
		type,
		listener
	}));
	const leaked = added.filter(
		(entry) =>
			!removed.some(
				(other) =>
					other.target === entry.target &&
					other.type === entry.type &&
					other.listener === entry.listener
			)
	);
	expect(leaked.map(({ type }) => type)).toEqual([]);
	expect(new Set(disconnect.mock.contexts)).toEqual(new Set(observe.mock.contexts));
});

test('in forced colors an open tooltip has a 1px CanvasText outline inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(TooltipHarness, { open: true });
	await expect.element(tooltip()).toBeVisible();

	expect(outline(tooltip().element())).toEqual(line(system('CanvasText')));
});

test('an open tooltip has no axe violations, contrast included', async () => {
	const { container } = await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeVisible();
	const content = tooltip().element();
	await settled(content);

	const results = await axe.run({ include: [container, content] });
	expect(results.violations).toEqual([]);

	const contrast = await axe.run(content, { runOnly: ['color-contrast'] });
	expect(contrast.violations).toEqual([]);
	expect(contrast.incomplete).toEqual([]);
	expect(contrast.passes[0]?.nodes).toHaveLength(2);
});
