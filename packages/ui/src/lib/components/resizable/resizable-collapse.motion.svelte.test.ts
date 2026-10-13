import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	panel,
	fill,
	state,
	box,
	width,
	focusHandle,
	recorder,
	path,
	largestStep,
	rendersState,
	renderStates,
	goesThrough
} from './resizable.test.utils.js';

test('collapsing and expanding spring the size, scaled by duration, while the content keeps its length', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 10000 });
	const node = panel().element();
	const content = node.firstElementChild as HTMLElement;
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const [animation] = node.getAnimations();
	animation.pause();
	const timing = animation.effect?.getComputedTiming();
	// A collapse takes 180/220 of the duration, on a spring that does not overshoot.
	expect(timing?.duration).toBeCloseTo((10000 * 180) / 220, 0);
	expect(timing?.easing).toMatch(/^linear\(/);
	let previous = Infinity;
	for (const fraction of [0, 0.1, 0.25, 0.5, 0.75]) {
		animation.currentTime = Number(timing?.duration) * fraction;
		const now = width(node);
		expect(now).toBeLessThanOrEqual(previous);
		expect(now + width(fill().element())).toBeCloseTo(400, 0);
		// The content keeps its length and moves with the handle, clipped by the panel.
		expect(width(content)).toBe(150);
		expect(box(content).left).toBeCloseTo(box(node).left, 0);
		previous = now;
	}
	animation.finish();
	await expect.poll(() => content.style.flex).toBe('');
	expect(width(node)).toBe(0);

	// Expanding takes the whole duration and passes its size by under 1%.
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const [expand] = node.getAnimations();
	expand.pause();
	expect(expand.effect?.getComputedTiming().duration).toBe(10000);
	let widest = 0;
	for (let step = 0; step <= 50; step++) {
		expand.currentTime = 200 * step;
		widest = Math.max(widest, width(node));
	}
	expect(widest).toBeGreaterThanOrEqual(150);
	expect(widest).toBeLessThan(151.5);
	expand.finish();
	await expect.poll(() => width(node)).toBe(150);

	// A size change that keeps the panel open does not animate.
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '166');
	expect(node.getAnimations()).toEqual([]);
	expect(width(node)).toBe(166);
});

test('by default the springs follow the panel duration', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 10000 });
	const node = panel().element();
	node.style.removeProperty('--palta-resizable-duration');
	node.style.setProperty('--palta-duration-panel', '10s');
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const timing = node.getAnimations()[0].effect?.getComputedTiming();
	expect(timing?.duration).toBeCloseTo((10000 * 180) / 220, 0);
	expect(timing?.easing).toMatch(/^linear\(/);
	node.getAnimations()[0].finish();
});

test('easing replaces the spring curve of collapsing and expanding, and duration still times them', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 10000, easing: 'ease-in' });
	const node = panel().element();
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const collapse = node.getAnimations()[0];
	expect(collapse.effect?.getComputedTiming().easing).toBe('ease-in');
	expect(collapse.effect?.getComputedTiming().duration).toBeCloseTo((10000 * 180) / 220, 0);
	collapse.finish();
	await expect.poll(() => width(node)).toBe(0);

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const expand = node.getAnimations()[0];
	expect(expand.effect?.getComputedTiming().easing).toBe('ease-in');
	expect(expand.effect?.getComputedTiming().duration).toBe(10000);
	expand.finish();
	await expect.poll(() => width(node)).toBe(150);
});

test('a drag springs on the same curve and settles at the same time as a collapse from the keyboard', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 1000 });
	const node = panel().element() as HTMLElement;
	const settle = (1000 * 180) / 220;

	// Released short of collapsing, the edge springs back to the minimum on the collapse spring.
	const drag = recorder();
	await drag.down();
	await drag.to(...path(150, 70, 8));
	const released = drag.frames.length;
	const from = drag.frames.at(-1)!.width;
	const start = performance.now();
	await drag.up();
	while (node.style.flex.startsWith('0 0')) await drag.hold(1);
	const dragTime = performance.now() - start;
	const dragCurve = drag.frames
		.slice(released)
		.map((frame) => [frame.time - start, (frame.width - from) / (100 - from)]);

	// The same spring from the keyboard, sampled frame by frame.
	const open = width(node);
	focusHandle();
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const [animation] = node.getAnimations();
	const keyCurve: number[][] = [];
	while (node.getAnimations().length > 0) {
		keyCurve.push([Number(animation.currentTime), (open - width(node)) / open]);
		await new Promise(requestAnimationFrame);
	}
	const keyTime = Number(animation.effect?.getComputedTiming().duration);

	expect(keyTime).toBeCloseTo(settle, 0);
	expect(Math.abs(dragTime - keyTime)).toBeLessThanOrEqual(60);
	// At the same time into each spring both have come the same share of the way.
	for (const [time, progress] of dragCurve) {
		const next = keyCurve.findIndex(([at]) => at >= time);
		if (next < 1) continue;
		const [t0, p0] = keyCurve[next - 1];
		const [t1, p1] = keyCurve[next];
		const expected = p0 + ((p1 - p0) * (time - t0)) / (t1 - t0 || 1);
		expect(Math.abs(progress - expected), `at ${Math.round(time)}ms`).toBeLessThanOrEqual(0.06);
	}
});

test('a size the app sets during a drag gives way to the drag, and one set during the expand animation turns it', async () => {
	const { rerender } = await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		duration: 220
	});
	const node = panel().element();

	await rerender({ collapsed: false });
	await expect.poll(() => node.getAnimations().length).toBe(1);
	node.getAnimations()[0].pause();
	await rerender({ size: 220 });
	await expect
		.poll(() => node.getAnimations().find((item) => item.playState === 'running'))
		.toBeTruthy();
	for (const animation of node.getAnimations()) animation.finish();
	await expect.poll(() => width(node)).toBe(220);

	const drag = recorder();
	await drag.down();
	await drag.to(...path(220, 200, 5));
	await rerender({ size: 120 });
	await drag.hold(2);
	expect(width(node)).toBeCloseTo(200, 0);
	await drag.up();
	await drag.hold(2);
	expect(width(node)).toBe(200);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '200');
});

test('a collapse the app turns back in onCollapsedChange springs open once the release spring ends, with no frame jump over 40px', async () => {
	const screen = await render(ResizableHarness, {
		collapsible: true,
		duration: 220,
		onCollapsedChange: (collapsed) => {
			if (collapsed) void screen.rerender({ collapsed: false });
		}
	});
	const drag = recorder();
	await drag.down();
	await drag.to(...path(150, 30, 10));
	await drag.up();
	await drag.hold(40);
	expect(drag.frames.at(-1)?.width).toBe(150);
	expect(largestStep(drag.frames)).toBeLessThanOrEqual(40);
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(state()).toHaveTextContent('unset expanded sheet closed');
});

test('with collapsedSize, a drag, Enter, and Home collapse the panel to exactly that size, and every frame of the drag shows the size it asks for', async () => {
	await render(ResizableHarness, { collapsible: true, collapsedSize: 30, duration: 220 });
	const node = panel().element() as HTMLElement;
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 30, 6));
	await drag.hold(20);
	expect(drag.frames.at(-1)).toMatchObject({ width: 30, collapsed: true });
	await drag.up();
	await drag.hold(5);
	rendersState(drag.frames);
	expect(width(node)).toBe(30);
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');

	focusHandle();
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.poll(() => node.getAnimations().length).toBe(0);
	await expect.poll(() => width(node)).toBe(150);
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.poll(() => node.getAnimations().length).toBe(0);
	await expect.poll(() => width(node)).toBe(30);
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAnimations().length).toBe(0);
	await expect.poll(() => width(node)).toBe(150);
	await userEvent.keyboard('{Home}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.poll(() => node.getAnimations().length).toBe(0);
	await expect.poll(() => width(node)).toBe(30);
});

test('with collapsedSize, the collapse point, the expand point, and the peek are measured from it', async () => {
	await render(ResizableHarness, { collapsible: true, collapsedSize: 30, duration: 220 });
	const drag = recorder();

	// It collapses below 30 + (100 - 30) * 0.5 = 65, and opens again past 30 + (100 - 30) * 0.75 = 82.5.
	await drag.down();
	await drag.to(...path(150, 67, 6));
	expect(drag.frames.at(-1)?.collapsed).toBe(false);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(100 - 0.3 * 33, 0);
	await drag.to(63);
	expect(drag.frames.at(-1)?.collapsed).toBe(true);
	await drag.hold(20);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(30 + 0.3 * 33, 0);

	await drag.to(...path(63, 81, 3));
	expect(drag.frames.at(-1)?.collapsed).toBe(true);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(30 + 0.3 * 51, 0);
	await drag.to(84);
	expect(drag.frames.at(-1)?.collapsed).toBe(false);
	await drag.up();
});

test('a drag on an expanded panel is resizing, and released past the collapse point the panel is collapsing and then collapsed', async () => {
	const { seen } = await renderStates({ collapsible: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await goesThrough(seen, []);
	await drag.to(...path(150, 60));
	await goesThrough(seen, ['resizing']);
	await drag.to(...path(60, 40));
	await goesThrough(seen, ['resizing', 'collapsing']);
	await drag.up();
	await goesThrough(seen, ['resizing', 'collapsing', 'collapsed']);
	expect(width(panel().element())).toBe(0);
});

test('released in the resistance zone, the panel is resizing until it springs back to its minimum, and then expanded', async () => {
	const { seen } = await renderStates({ collapsible: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 70));
	await drag.up();
	expect(seen().calls).toEqual(['resizing']);
	expect(width(panel().element())).toBeLessThan(100);
	await goesThrough(seen, ['resizing', 'expanded']);
	expect(width(panel().element())).toBe(100);
});

test('dragged out of collapsed, the panel is peeking, then expanding past the expand point, then resizing, and expanded on release', async () => {
	const { seen } = await renderStates({ collapsible: true, collapsed: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(0, 60, 6));
	await goesThrough(seen, ['peeking']);
	await drag.to(...path(60, 84, 6));
	await goesThrough(seen, ['peeking', 'expanding']);
	await drag.to(...path(84, 120, 6));
	await drag.hold(20);
	await goesThrough(seen, ['peeking', 'expanding', 'resizing']);
	await drag.up();
	await goesThrough(seen, ['peeking', 'expanding', 'resizing', 'expanded']);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '120');
});

test('Enter during the collapse turns the panel to expanding, and it ends expanded', async () => {
	const { seen } = await renderStates({ collapsible: true, duration: 2000 });
	const node = panel().element();
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => width(node)).toBeLessThan(120);
	await userEvent.keyboard('{Enter}');
	await goesThrough(seen, ['collapsing', 'expanding']);
	for (const animation of node.getAnimations()) animation.finish();
	await goesThrough(seen, ['collapsing', 'expanding', 'expanded']);
});
