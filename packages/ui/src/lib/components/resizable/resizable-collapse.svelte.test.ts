import { tick, type ComponentProps } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	panel,
	fill,
	state,
	box,
	width,
	height,
	focusHandle,
	press,
	near,
	dragTo,
	recorder,
	path,
	largestStep,
	rendersState
} from './resizable.test.utils.js';
import type { ResizableState } from './types.js';

const value = (separator: Element) => Number(separator.getAttribute('aria-valuenow'));

/** The bound size the harness shows. */
const bound = () => Number(state().element().textContent?.trim().split(/\s+/)[0]);

/** Each value an attribute of `node` takes from now on, in order. */
function attributeValues(node: Element, name: string) {
	const before: (string | null)[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records) before.push(record.oldValue);
	});
	observer.observe(node, { attributeFilter: [name], attributeOldValue: true });
	onTestFinished(() => observer.disconnect());
	return () => {
		for (const record of observer.takeRecords()) before.push(record.oldValue);
		return before.length === 0 ? [] : [...before.slice(1), node.getAttribute(name)];
	};
}

/**
 * Renders the harness and records the states of the sized panel from then on: the calls of
 * `onStateChange`, and the values that `bind:state` and `data-state` take.
 */
async function renderStates(props: ComponentProps<typeof ResizableHarness> = {}) {
	const calls: ResizableState[] = [];
	const screen = await render(ResizableHarness, {
		...props,
		onStateChange: (next: ResizableState) => calls.push(next)
	});
	const attribute = attributeValues(panel().element(), 'data-state');
	const bound = attributeValues(state().element(), 'data-panel-state');
	return { screen, seen: () => ({ calls: [...calls], bound: bound(), attribute: attribute() }) };
}

/** Waits until the callback, the binding, and the attribute have each gone through `sequence`. */
async function goesThrough(seen: () => object, sequence: ResizableState[], timeout = 3000) {
	await expect
		.poll(seen, { timeout })
		.toEqual({ calls: sequence, bound: sequence, attribute: sequence });
}

test('size and collapsed bind both ways, and the callbacks report only what the user changes', async () => {
	const onSizeChange = vi.fn();
	const onCollapsedChange = vi.fn();
	const { rerender } = await render(ResizableHarness, {
		collapsible: true,
		onSizeChange,
		onCollapsedChange
	});
	await expect.element(state()).toHaveTextContent('unset expanded sheet closed');

	await rerender({ size: 180 });
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '180');
	expect(width(panel().element())).toBe(180);
	await rerender({ collapsed: true });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await rerender({ collapsed: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(onSizeChange).not.toHaveBeenCalled();
	expect(onCollapsedChange).not.toHaveBeenCalled();

	focusHandle();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(state()).toHaveTextContent('196 expanded sheet closed');
	expect(onSizeChange).toHaveBeenCalledExactlyOnceWith(196);

	// A drag shows its size as it goes, and writes and reports it once, when it ends.
	await press(handle().element());
	await dragTo(204.25 - 20);
	await near(() => width(panel().element()), 216);
	await dragTo(204.25 - 30);
	await near(() => width(panel().element()), 226);
	expect(bound()).toBe(196);
	expect(onSizeChange).toHaveBeenCalledTimes(1);
	await commands.mouse({ button: 'up' });
	await near(bound, 226);
	const dragged = bound();
	expect(value(handle().element())).toBe(dragged);
	expect(onSizeChange).toHaveBeenLastCalledWith(dragged);
	expect(onSizeChange).toHaveBeenCalledTimes(2);

	focusHandle();
	await userEvent.keyboard('{Enter}');
	await expect.element(state()).toHaveTextContent(`${dragged} collapsed sheet closed`);
	expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(true);
});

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

test('reduced motion collapses and expands at once, even with a duration set', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 5000, reducedMotion: true });
	const node = panel().element();
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await tick();
	expect(node.getAnimations()).toEqual([]);
	expect(width(node)).toBe(0);
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await tick();
	expect(node.getAnimations()).toEqual([]);
	expect(width(node)).toBe(150);
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(ResizableHarness, { collapsible: true, duration: 5000 });
	const node = panel().element();
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await tick();
	expect(node.getAnimations()).toEqual([]);
	expect(width(node)).toBe(0);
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

test('collapsed to collapsedSize, the content keeps its layout, clipped, and a header at its start stays visible and usable', async () => {
	for (const order of ['end', 'start'] as const) {
		const screen = await render(ResizableHarness, {
			direction: 'vertical',
			order,
			collapsible: true,
			collapsed: true,
			collapsedSize: 32,
			header: true
		});
		const node = panel().element();
		const content = node.firstElementChild as HTMLElement;
		const logs = page.getByRole('button', { name: 'Logs' });
		expect(height(node)).toBe(32);
		expect(height(content)).toBeGreaterThan(32);
		expect(content.inert).toBe(false);
		const header = box(logs.element());
		expect(header.top).toBe(box(node).top);
		expect(header.bottom).toBeLessThanOrEqual(box(node).bottom);
		expect(document.elementFromPoint(header.left + 10, header.top + header.height / 2)).toBe(
			logs.element()
		);

		await logs.click();
		await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
		await expect.poll(() => height(node)).toBe(150);
		await screen.unmount();
	}
});

test('in development, a collapsedSize at or above the minimum warns, and the panel collapses to 0', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(ResizableHarness, { collapsible: true, collapsed: true, collapsedSize: 100 });
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('collapsedSize 100');
	expect(width(panel().element())).toBe(0);
	await expect.element(handle()).toHaveAttribute('aria-valuemin', '0');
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

test('held past the collapse point until the spring settles, the panel is peeking until the release', async () => {
	const { seen } = await renderStates({ collapsible: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 40));
	await drag.hold(20);
	await goesThrough(seen, ['resizing', 'collapsing', 'peeking']);
	await drag.up();
	await goesThrough(seen, ['resizing', 'collapsing', 'peeking', 'collapsing', 'collapsed']);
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

test('dragged out of collapsed and released short of the expand point, the panel is peeking, then collapsing, then collapsed', async () => {
	const { seen } = await renderStates({ collapsible: true, collapsed: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(0, 60, 4));
	await goesThrough(seen, ['peeking']);
	await drag.up();
	await goesThrough(seen, ['peeking', 'collapsing', 'collapsed']);
});

test('Enter on the handle collapses through collapsing and expands through expanding', async () => {
	const { seen } = await renderStates({ collapsible: true, duration: 220 });
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await goesThrough(seen, ['collapsing', 'collapsed']);
	await userEvent.keyboard('{Enter}');
	await goesThrough(seen, ['collapsing', 'collapsed', 'expanding', 'expanded']);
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

test('a change to bind:collapsed goes through the same states as Enter', async () => {
	const { screen, seen } = await renderStates({ collapsible: true, duration: 220 });

	await screen.rerender({ collapsed: true });
	await goesThrough(seen, ['collapsing', 'collapsed']);
	await screen.rerender({ collapsed: false });
	await goesThrough(seen, ['collapsing', 'collapsed', 'expanding', 'expanded']);
});

test('under reduced motion the panel is never expanding or collapsing, and a drag is still resizing or peeking', async () => {
	const { seen } = await renderStates({ collapsible: true });
	focusHandle();

	await userEvent.keyboard('{Enter}');
	await goesThrough(seen, ['collapsed']);
	await userEvent.keyboard('{Enter}');
	await goesThrough(seen, ['collapsed', 'expanded']);

	let drag = recorder();
	await drag.down();
	await drag.to(...path(150, 40));
	await goesThrough(seen, ['collapsed', 'expanded', 'resizing', 'peeking']);
	await drag.up();
	await goesThrough(seen, ['collapsed', 'expanded', 'resizing', 'peeking', 'collapsed']);

	drag = recorder();
	await drag.down();
	await drag.to(...path(0, 120, 6));
	await drag.up();
	await goesThrough(seen, [
		'collapsed',
		'expanded',
		'resizing',
		'peeking',
		'collapsed',
		'peeking',
		'resizing',
		'expanded'
	]);
});

test('every panel has data-state, and a panel that cannot collapse is resizing during a drag and then expanded, also after a stretch past its maximum', async () => {
	const { seen } = await renderStates({ duration: 220 });
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(fill()).toHaveAttribute('data-state', 'expanded');

	let drag = recorder();
	await drag.down();
	await drag.to(...path(150, 200));
	await goesThrough(seen, ['resizing']);
	await drag.up();
	await goesThrough(seen, ['resizing', 'expanded']);

	drag = recorder();
	await drag.down();
	await drag.to(...path(200, 280));
	await drag.up();
	await goesThrough(seen, ['resizing', 'expanded', 'resizing', 'expanded']);
	expect(width(panel().element())).toBe(250);
});

test('a state written from outside is put back, with a warning in development', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { screen, seen } = await renderStates({ collapsible: true });

	await screen.rerender({ state: 'collapsed' });
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('state');
	await expect.element(state()).toHaveAttribute('data-panel-state', 'expanded');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(seen().calls).toEqual([]);
	expect(width(panel().element())).toBe(150);
});
