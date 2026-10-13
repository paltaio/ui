import { afterEach, expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ScrollAreaHarness from './ScrollAreaHarness.test.svelte';
import { inset, parts, sleep, snapped, trackPointer } from './scroll-area.test.utils.js';

// Parks the mouse away from the area, so the next harness does not render under it.
afterEach(async () => {
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

test('type hover shows the scrollbar while the pointer is over the area', async () => {
	await render(ScrollAreaHarness, { scrollHideDelay: 200 });
	const { bar } = parts();

	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
	expect(getComputedStyle(bar).pointerEvents).toBe('none');

	await page.getByTestId('area').hover();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	expect(getComputedStyle(bar).pointerEvents).toBe('auto');

	await page.getByText('Outside').hover();
	await sleep(100);
	expect(bar.dataset.state).toBe('visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('type hover also shows the scrollbar while the viewport scrolls', async () => {
	await render(ScrollAreaHarness);
	const { viewport, bar } = parts();

	viewport.scrollTop = 100;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('type scroll shows the scrollbar only while scrolling or while the pointer is on it', async () => {
	await render(ScrollAreaHarness, { type: 'scroll', scrollHideDelay: 300 });
	const { viewport, bar } = parts();

	await page.getByTestId('area').hover({ position: { x: 1, y: 1 } });
	await sleep(50);
	expect(bar.dataset.state).toBe('hidden');

	viewport.scrollTop = 100;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');

	viewport.scrollTop = 0;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await page.elementLocator(bar).hover();
	await sleep(600);
	expect(bar.dataset.state).toBe('visible');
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
		await sleep(150);
		const travelled = pointer() - bar.getBoundingClientRect().left - inset(bar) - grab;
		expect(Math.abs(viewport.scrollLeft - (travelled / range) * max)).toBeLessThanOrEqual(1);
		expect(Math.abs(viewport.scrollLeft - position)).toBeLessThan(card / 4);
	}
	await commands.mouse({ button: 'up' });
	await expect.poll(() => snapped(viewport)).toBe(true);
	expect(viewport.style.scrollSnapType).toBe('');
});
