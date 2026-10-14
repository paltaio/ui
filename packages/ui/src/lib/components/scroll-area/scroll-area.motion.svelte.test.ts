import { afterEach, expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, hoverStart, wait } from '../shared.test.utils.js';
import ScrollAreaHarness from './ScrollAreaHarness.test.svelte';
import { inset, parts, snapped, trackPointer } from './scroll-area.test.utils.js';

// Parks the mouse away from the area, so the next harness does not render under it.
afterEach(hoverStart);

const opacity = (node: HTMLElement) => parseFloat(getComputedStyle(node).opacity);

/** Whether a press at the middle of the element lands on it or inside it. */
function takesPresses(node: HTMLElement) {
	const box = node.getBoundingClientRect();
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	return hit !== null && node.contains(hit);
}

/** Calls `read` on every frame for `ms` milliseconds, and notes the frame time with each value. */
async function sample<T>(read: () => T, ms: number) {
	const frames: { at: number; value: T }[] = [];
	const end = performance.now() + ms;
	while (performance.now() < end) {
		const at = await frame();
		frames.push({ at, value: read() });
	}
	return frames;
}

/** From now on, notes each value the `data-state` of the element takes. */
function states(node: HTMLElement) {
	const seen: (string | undefined)[] = [];
	const observer = new MutationObserver(() => seen.push(node.dataset.state));
	observer.observe(node, { attributeFilter: ['data-state'] });
	onTestFinished(() => observer.disconnect());
	return seen;
}

test('type hover keeps the scrollbar for the delay after the pointer leaves, then fades it out and lets presses through', async () => {
	const delay = 600;
	await render(ScrollAreaHarness, { scrollHideDelay: delay });
	const { area, bar } = parts();
	const exit = parseFloat(getComputedStyle(bar).transitionDuration) * 1000;

	expect(exit).toBeGreaterThan(0);
	expect(opacity(bar)).toBe(0);
	expect(takesPresses(bar)).toBe(false);

	await page.getByTestId('area').hover();
	await expect.poll(() => opacity(bar)).toBe(1);
	expect(takesPresses(bar)).toBe(true);

	let left = NaN;
	area.addEventListener('pointerleave', () => (left = performance.now()), { once: true });
	await page.getByText('Outside').hover();
	const frames = (
		await sample(() => ({ opacity: opacity(bar), presses: takesPresses(bar) }), delay + exit + 300)
	).filter(({ at }) => at >= left);
	const held = frames.filter(({ at }) => at - left <= delay - 50).map(({ value }) => value);
	const gone = frames.filter(({ at }) => at - left >= delay + exit + 100).map(({ value }) => value);

	expect(held.length).toBeGreaterThan(0);
	expect(held).toEqual(held.map(() => ({ opacity: 1, presses: true })));
	expect(gone.length).toBeGreaterThan(0);
	expect(gone).toEqual(gone.map(() => ({ opacity: 0, presses: false })));
});

test('type hover also shows the scrollbar while the viewport scrolls', async () => {
	await render(ScrollAreaHarness);
	const { viewport, bar } = parts();
	const seen = states(bar);

	viewport.scrollTop = 100;
	await expect.poll(() => seen).toEqual(['visible', 'hidden']);
});

test('type scroll shows the scrollbar only while scrolling or while the pointer is on it', async () => {
	await render(ScrollAreaHarness, { type: 'scroll', scrollHideDelay: 300 });
	const { viewport, bar } = parts();

	await page.getByTestId('area').hover({ position: { x: 1, y: 1 } });
	await wait(50);
	expect(bar.dataset.state).toBe('hidden');

	const seen = states(bar);
	viewport.scrollTop = 100;
	await expect.poll(() => seen).toEqual(['visible', 'hidden']);

	viewport.scrollTop = 0;
	await expect.poll(() => seen.length).toBeGreaterThan(2);
	await page.elementLocator(bar).hover();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await wait(600);
	expect(bar.dataset.state).toBe('visible');
	expect(opacity(bar)).toBe(1);
});

test('dragging the thumb of a snapping viewport follows the pointer, then snaps on release', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', type: 'auto', snap: true });
	const { viewport, bar, thumb } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	expect(getComputedStyle(viewport).scrollSnapType).toBe('x mandatory');
	const max = viewport.scrollWidth - viewport.clientWidth;
	const card = viewport.querySelector<HTMLElement>('.card')!.offsetWidth;
	const length = thumb.getBoundingClientRect().width;
	const range = bar.clientWidth - 2 * inset(bar) - length;
	// Where the pointer goes, as a share of the bar, to scroll the thumb center to `position`.
	const pointerFor = (position: number) =>
		(inset(bar) + length / 2 + (position / max) * range) / bar.clientWidth;
	const pointer = trackPointer(bar, 'clientX');
	const selector = page.elementLocator(bar).selector;
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({
		to: { selector: page.elementLocator(thumb).selector, x: 0.5, y: 0.5 },
		button: 'down'
	});
	const grab = pointer() - thumb.getBoundingClientRect().left;
	for (const position of [card * 1.5, card * 4.4, card * 2.6]) {
		await commands.mouse({ to: { selector, x: pointerFor(position), y: 0.5 } });
		await wait(150);
		const travelled = pointer() - bar.getBoundingClientRect().left - inset(bar) - grab;
		expect(Math.abs(viewport.scrollLeft - (travelled / range) * max)).toBeLessThanOrEqual(1);
		expect(Math.abs(viewport.scrollLeft - position)).toBeLessThan(card / 4);
	}
	await commands.mouse({ button: 'up' });
	await expect.poll(() => snapped(viewport)).toBe(true);
	expect(getComputedStyle(viewport).scrollSnapType).toBe('x mandatory');
});
