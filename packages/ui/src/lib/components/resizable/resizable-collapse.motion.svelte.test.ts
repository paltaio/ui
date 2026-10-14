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
	goesThrough,
	inFrame,
	keyInFrame,
	sample,
	expectTimed
} from './resizable.test.utils.js';

/** The sized panel's length, the length of the panel that fills, its content, and its state. */
function reader(node: HTMLElement) {
	const content = node.firstElementChild as HTMLElement;
	return () => ({
		width: width(node),
		fill: width(fill().element()),
		content: width(content),
		offset: box(content).left - box(node).left,
		state: node.dataset.state
	});
}

test('collapsing and expanding spring the size, scaled by duration, while the content keeps its length', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 1000 });
	const node = panel().element() as HTMLElement;
	const read = reader(node);
	focusHandle();

	// A collapse takes 180/220 of the duration, on a spring that does not overshoot.
	const collapse = (1000 * 180) / 220;
	let start = await keyInFrame('Enter');
	const shut = await sample(start, read, (now) => now.state === 'collapsed');
	expectTimed(shut, 'collapsing', 'collapsed', collapse);
	let previous = Infinity;
	for (const { value } of shut) {
		expect(value.width).toBeLessThanOrEqual(previous + 0.01);
		expect(value.width + value.fill).toBeCloseTo(400, 0);
		previous = value.width;
		if (value.state === 'collapsed') continue;
		// The content keeps its length and moves with the handle, clipped by the panel.
		expect(value.content).toBe(150);
		expect(value.offset).toBeCloseTo(0, 0);
	}
	// A spring covers most of the way in the first third of its time.
	const early = shut.filter(
		({ elapsed }) => elapsed > 0.25 * collapse && elapsed < 0.35 * collapse
	);
	expect(early.length).toBeGreaterThan(0);
	for (const { value } of early) expect((150 - value.width) / 150).toBeGreaterThan(0.5);
	expect(width(node)).toBe(0);

	// Expanding takes the whole duration and passes its size by under 1%.
	start = await keyInFrame('Enter');
	const opened = await sample(start, read, (now) => now.state === 'expanded');
	expectTimed(opened, 'expanding', 'expanded', 1000);
	const widest = Math.max(...opened.map(({ value }) => value.width));
	expect(widest).toBeGreaterThanOrEqual(150);
	expect(widest).toBeLessThan(151.5);
	for (const { value } of opened) expect(value.content).toBe(150);
	expect(width(node)).toBe(150);

	// A size change that keeps the panel open shows in the next frame.
	start = await keyInFrame('ArrowLeft');
	const [next] = await sample(start, read, () => true);
	expect(next.value).toMatchObject({ width: 166, state: 'expanded' });
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '166');
});

test('a long travel takes 1.6ms a pixel, so the edge moves at most 40px a frame', async () => {
	await render(ResizableHarness, {
		collapsible: true,
		duration: 220,
		width: 1001,
		defaultSize: 800,
		maxSize: 900
	});
	const node = panel().element() as HTMLElement;
	const read = reader(node);
	focusHandle();

	for (const [moving, rest, to] of [
		['collapsing', 'collapsed', 0],
		['expanding', 'expanded', 800]
	] as const) {
		const start = await keyInFrame('Enter');
		const seen = await sample(start, read, (now) => now.state === rest);
		expectTimed(seen, moving, rest, 1.6 * 800);
		const step = Math.max(
			...seen.slice(1).map(({ elapsed, value }, index) => {
				const before = seen[index];
				const scale = Math.min(1, 1000 / 60 / (elapsed - before.elapsed));
				return Math.abs(value.width - before.value.width) * scale;
			})
		);
		expect(step).toBeLessThanOrEqual(40);
		expect(width(node)).toBe(to);
	}
});

test('by default the springs follow the panel duration', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 10000 });
	const node = panel().element() as HTMLElement;
	node.style.removeProperty('--palta-resizable-duration');
	node.style.setProperty('--palta-duration-panel', '1s');
	focusHandle();

	const start = await keyInFrame('Enter');
	const seen = await sample(start, reader(node), (now) => now.state === 'collapsed');
	expectTimed(seen, 'collapsing', 'collapsed', (1000 * 180) / 220);
});

test('easing replaces the spring curve of collapsing and expanding, and duration still times them', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 1000, easing: 'ease-in' });
	const node = panel().element() as HTMLElement;
	const read = reader(node);
	focusHandle();

	const collapse = (1000 * 180) / 220;
	let start = await keyInFrame('Enter');
	const shut = await sample(start, read, (now) => now.state === 'collapsed');
	expectTimed(shut, 'collapsing', 'collapsed', collapse);
	// Easing in, the edge has covered little of the way in the first quarter of its time.
	const early = shut.filter(({ elapsed }) => elapsed > 0.2 * collapse && elapsed < 0.3 * collapse);
	expect(early.length).toBeGreaterThan(0);
	for (const { value } of early) expect((150 - value.width) / 150).toBeLessThan(0.2);
	expect(width(node)).toBe(0);

	start = await keyInFrame('Enter');
	const opened = await sample(start, read, (now) => now.state === 'expanded');
	expectTimed(opened, 'expanding', 'expanded', 1000);
	expect(Math.max(...opened.map(({ value }) => value.width))).toBe(150);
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
	const pressed = await keyInFrame('Enter');
	const seen = await sample(pressed, reader(node), (now) => now.state === 'collapsed');
	expectTimed(seen, 'collapsing', 'collapsed', settle);
	const keyCurve = [
		[0, 0],
		...seen.map(({ elapsed, value }) => [elapsed, (open - value.width) / open])
	];

	expect(Math.abs(dragTime - settle)).toBeLessThanOrEqual(60);
	// At the same time into each spring both have come the same share of the way. The transition
	// may start a frame after the key.
	const keyAt = (time: number) => {
		const next = keyCurve.findIndex(([at]) => at >= time);
		if (next < 1) return null;
		const [t0, p0] = keyCurve[next - 1];
		const [t1, p1] = keyCurve[next];
		return p0 + ((p1 - p0) * (time - t0)) / (t1 - t0 || 1);
	};
	for (const [time, progress] of dragCurve) {
		const now = keyAt(time);
		const late = keyAt(time + 1000 / 60);
		if (now === null || late === null) continue;
		const off = Math.min(Math.abs(progress - now), Math.abs(progress - late));
		expect(off, `at ${Math.round(time)}ms`).toBeLessThanOrEqual(0.06);
	}
});

test('a press during an expand holds the edge, and released without moving it lets the expand go on, while a click during a collapse opens the panel from where it holds', async () => {
	await render(ResizableHarness, { collapsible: true, collapsed: true, duration: 1000 });
	const node = panel().element() as HTMLElement;
	const read = reader(node);
	focusHandle();

	await keyInFrame('Enter');
	await expect.poll(() => width(node)).toBeGreaterThan(30);
	let press = recorder();
	await press.down();
	let held = press.frames[0].width;
	expect(held).toBeLessThan(140);
	await press.hold(10);
	for (const frame of press.frames) expect(frame.width).toBeCloseTo(held, 0);
	let start = performance.now();
	press.send('pointerup');
	const opened = await sample(start, read, (now) => now.state === 'expanded');
	expectTimed(opened, 'expanding', 'expanded', 1000);
	const widths = [held, ...opened.map(({ value }) => value.width)];
	const peak = widths.indexOf(Math.max(...widths));
	for (const [index, now] of widths.slice(1, peak + 1).entries()) {
		expect(now).toBeGreaterThanOrEqual(widths[index] - 0.01);
	}
	expect(widths[peak]).toBeLessThan(151.5);
	expect(width(node)).toBe(150);

	await keyInFrame('Enter');
	await expect.poll(() => width(node)).toBeLessThan(120);
	press = recorder();
	await press.down();
	held = press.frames[0].width;
	expect(held).toBeGreaterThan(5);
	await press.hold(5);
	for (const frame of press.frames) expect(frame.width).toBeCloseTo(held, 0);
	start = performance.now();
	press.send('pointerup');
	const reopened = await sample(start, read, (now) => now.state === 'expanded');
	expect(reopened[0].value.width).toBeGreaterThanOrEqual(held - 0.01);
	expect(Math.max(...reopened.map(({ value }) => value.width))).toBeLessThan(151.5);
	expect(width(node)).toBe(150);
	await expect.element(state()).toHaveTextContent('unset expanded sheet closed');
});

test('a size the app sets during a drag gives way to the drag, and one set during the expand turns it', async () => {
	const { rerender } = await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		duration: 2000
	});
	const node = panel().element() as HTMLElement;

	await rerender({ collapsed: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'expanding');
	await expect.poll(() => width(node)).toBeGreaterThan(20);
	const turned = width(node);
	expect(turned).toBeLessThan(140);
	const retarget = await inFrame(() => rerender({ size: 220 }));
	const seen = await sample(retarget, reader(node), (now) => now.state === 'expanded');
	// The turn takes the whole duration from where the panel is.
	expectTimed(seen, 'expanding', 'expanded', 2000);
	const widths = [turned, ...seen.map(({ value }) => value.width)];
	// It goes on from where it was, up to the new size.
	const peak = widths.indexOf(Math.max(...widths));
	for (const [index, now] of widths.slice(1, peak + 1).entries()) {
		expect(now).toBeGreaterThanOrEqual(widths[index] - 0.01);
	}
	expect(widths[peak]).toBeGreaterThanOrEqual(220);
	expect(widths[peak]).toBeLessThan(222.2);
	expect(width(node)).toBe(220);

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
	expect(width(node)).toBe(150);
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(width(node)).toBe(30);
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(width(node)).toBe(150);
	await userEvent.keyboard('{Home}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(width(node)).toBe(30);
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
	await goesThrough(seen, ['collapsing', 'expanding', 'expanded']);
	expect(width(node)).toBe(150);
});
