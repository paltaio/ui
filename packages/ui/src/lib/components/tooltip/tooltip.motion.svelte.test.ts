import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import TooltipHarness from './TooltipHarness.test.svelte';
import { button, settled, tab, tooltip } from './tooltip.test.utils.js';

// Parks the mouse away from the triggers, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

/** Makes the enter and exit of the tooltip take 10 seconds, so a test can step through them. */
function slowMotion() {
	const html = document.documentElement;
	html.style.setProperty('--palta-duration-menu', '10000ms');
	html.style.setProperty('--palta-duration-hover', '10000ms');
	onTestFinished(() => {
		html.style.removeProperty('--palta-duration-menu');
		html.style.removeProperty('--palta-duration-hover');
	});
}

const finish = (element: Element) => {
	for (const animation of element.getAnimations()) animation.finish();
};

test('closing keeps the content in the DOM, closed and taking no presses, until its exit ends', async () => {
	slowMotion();
	await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeInTheDocument();
	const content = tooltip().element() as HTMLElement;
	finish(content);

	await userEvent.keyboard('{Escape}');
	await expect.element(tooltip()).toHaveAttribute('data-state', 'closed');
	expect(content.isConnected).toBe(true);
	expect(content.getAnimations().length).toBeGreaterThan(0);
	const box = content.getBoundingClientRect();
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	expect(content.contains(hit)).toBe(false);

	finish(content);
	await expect.element(tooltip()).not.toBeInTheDocument();
});

test('opening again while it closes keeps the same element and turns around from where it got', async () => {
	slowMotion();
	const { rerender } = await render(TooltipHarness);
	await tab();
	await expect.element(tooltip()).toBeInTheDocument();
	const content = tooltip().element() as HTMLElement;
	finish(content);
	const opacity = () => Number(getComputedStyle(content).opacity);
	const halfway = () => {
		for (const animation of content.getAnimations()) {
			animation.pause();
			animation.currentTime = Number(animation.effect?.getComputedTiming().duration) / 2;
		}
	};

	await userEvent.keyboard('{Escape}');
	await expect.element(tooltip()).toHaveAttribute('data-state', 'closed');
	await expect.poll(() => content.getAnimations().length).toBeGreaterThan(0);
	halfway();
	const closing = opacity();
	expect(closing).toBeGreaterThan(0);
	expect(closing).toBeLessThan(1);

	await rerender({ open: true });
	await expect.element(tooltip()).toHaveAttribute('data-state', 'open');
	expect(tooltip().element()).toBe(content);
	for (const animation of content.getAnimations()) animation.pause();
	expect(opacity()).toBeCloseTo(closing, 1);
	finish(content);
	expect(opacity()).toBe(1);
});

test('a tooltip shown on a pressed trigger lines up with the trigger at rest', async () => {
	const { rerender } = await render(TooltipHarness, { side: 'bottom' });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const trigger = button('Edit').element();
	const rest = trigger.getBoundingClientRect().bottom;

	await commands.mouse({
		to: { selector: button('Edit').selector, x: 0.5, y: 0.5 },
		button: 'down'
	});
	await settled(trigger);
	expect(getComputedStyle(trigger).scale).not.toBe('none');
	await rerender({ open: true });
	await expect.element(tooltip()).toBeInTheDocument();
	const content = tooltip().element();
	finish(content);
	for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
	expect(Math.abs(content.getBoundingClientRect().top - (rest + 6))).toBeLessThanOrEqual(0.1);
});
