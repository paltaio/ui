import { afterEach, expect, onTestFinished, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { frame, hoverStart } from '../shared.test.utils.js';
import { readsBeyond, watchScrollWork } from '../scroll-work.test.utils.js';
import ScrollAreaRevealHarness from './ScrollAreaRevealHarness.test.svelte';
import { inset, parts } from './scroll-area.test.utils.js';

afterEach(hoverStart);

/**
 * From now on until the test ends, after each frame with a scroll event, notes the thumb's offset
 * along the track and the offset it should have for the viewport's `scrollTop`. The note is taken
 * in an animation-frame callback queued from a `scroll` listener added after ScrollArea's, so it
 * runs after ScrollArea's own callback in the same frame.
 */
function watchThumb() {
	const { viewport, bar, thumb } = parts();
	const notes: { actual: number; expected: number }[] = [];
	let queued = false;
	const listener = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			const box = bar.getBoundingClientRect();
			const length = thumb.getBoundingClientRect().height;
			const range = box.height - 2 * inset(bar) - length;
			const max = viewport.scrollHeight - viewport.clientHeight;
			notes.push({
				actual: thumb.getBoundingClientRect().top - box.top - inset(bar),
				expected: max > 0 ? (viewport.scrollTop / max) * range : 0
			});
		});
	};
	viewport.addEventListener('scroll', listener, { passive: true });
	onTestFinished(() => viewport.removeEventListener('scroll', listener));
	return notes;
}

/** Scrolls the viewport by `px` once per frame, `count` times, in a task between frames. */
async function scrollEachFrame(viewport: HTMLElement, px: number, count: number) {
	for (let i = 0; i < count; i++) {
		await frame();
		await new Promise((resolve) => setTimeout(resolve));
		viewport.scrollTop += px;
	}
	await frame();
	await frame();
}

test('the thumb shows the scroll offset of the frame it is painted in', async () => {
	await render(ScrollAreaRevealHarness, { type: 'auto' });
	const { viewport, bar } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const notes = watchThumb();

	await scrollEachFrame(viewport, 37, 20);
	await scrollEachFrame(viewport, -23, 20);
	expect(notes.length, 'frames with a scroll').toBeGreaterThan(30);
	expect(
		notes.filter(({ actual, expected }) => Math.abs(actual - expected) > 1),
		'frames whose thumb is off the offset'
	).toEqual([]);
});

test('a scroll event writes no style and reads no layout; the thumb moves in one frame callback per frame', async () => {
	const work = watchScrollWork();
	await render(ScrollAreaRevealHarness, { type: 'auto' });
	const { viewport, bar } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const listenedFrom = work.listeners.length;
	const queuedFrom = work.queued.length;

	await scrollEachFrame(viewport, 31, 20);
	const listened = work.listeners.slice(listenedFrom).filter((c) => c.source === 'scroll-area');
	expect(listened.length, "ScrollArea's scroll listener ran").toBeGreaterThan(10);
	expect(
		listened
			.filter((c) => c.styles > 0 || c.boxes > 0 || readsBeyond(c, []).length > 0)
			.map((c) => ({ styles: c.styles, boxes: c.boxes, reads: c.reads })),
		'scroll events that wrote a style or read layout'
	).toEqual([]);
	const queued = work.queued.slice(queuedFrom).filter((q) => q.source === 'scroll-area');
	const perFrame = new Map<number, number>();
	for (const q of queued) perFrame.set(q.frame, (perFrame.get(q.frame) ?? 0) + 1);
	expect(
		[...new Set(listened.map((c) => c.frame))].filter((f) => perFrame.get(f) !== 1),
		'frames with a scroll and not exactly one frame callback'
	).toEqual([]);
});

test('with a 2px end sentinel and a second scroll listener that reads the content height, anchoring keeps the end in view', async () => {
	expect(CSS.supports('overflow-anchor', 'auto')).toBe(true);
	const { component } = await render(ScrollAreaRevealHarness, { type: 'auto', sentinel: true });
	const { viewport, bar } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	let read = 0;
	const reader = () => {
		read += viewport.scrollHeight;
	};
	viewport.addEventListener('scroll', reader, { passive: true });
	onTestFinished(() => viewport.removeEventListener('scroll', reader));
	const fromEnd = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;

	viewport.scrollTop = viewport.scrollHeight;
	await frame();
	viewport.scrollTop -= 300;
	await frame();
	await frame();
	viewport.scrollTop = viewport.scrollHeight;
	await frame();
	await frame();
	const distances: number[] = [];
	for (let i = 0; i < 60; i++) {
		component.grow();
		await frame();
		distances.push(fromEnd());
	}
	expect(read, 'the second listener read').toBeGreaterThan(0);
	expect(
		distances.filter((d) => d > 1),
		'frames with the end out of view'
	).toEqual([]);
});
