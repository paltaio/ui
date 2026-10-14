import { expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	panel,
	box,
	width,
	press,
	overlay,
	dragTo,
	type Frame,
	recorder,
	path,
	largestStep,
	sample,
	expectTimed
} from './resizable.test.utils.js';

/** Pixels between a handle and the panel it resizes; 0 while the handle sits on the panel's edge. */
function gap(node: Element, panelNode: Element) {
	const vertical = node.getAttribute('aria-orientation') === 'horizontal';
	const h = box(node);
	const p = box(panelNode);
	const [hs, he, ps, pe] = vertical
		? [h.top, h.bottom, p.top, p.bottom]
		: [h.left, h.right, p.left, p.right];
	return ps >= he - 0.5 ? ps - he : hs - pe;
}

const flips = (frames: Frame[]) =>
	frames.slice(1).filter((frame, index) => frame.collapsed !== frames[index].collapsed).length;

test('dragging across the collapse point and back moves the edge at most 40px a frame', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 20));
	await drag.hold(20);
	expect(drag.frames.at(-1)?.collapsed).toBe(true);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(6, 0);
	await drag.to(...path(20, 150));
	await drag.hold(30);
	expect(drag.frames.at(-1)?.collapsed).toBe(false);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(150, 0);
	await drag.up();

	expect(largestStep(drag.frames)).toBeLessThanOrEqual(40);
});

test('a pointer that wavers 4px either way at the collapse point or the expand point flips nothing', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 220 });
	const drag = recorder();
	const waver = (at: number) =>
		Array.from({ length: 10 }, (_, index) => at + (index % 2 === 0 ? 4 : -4));

	await drag.down();
	await drag.to(...path(150, 46));
	await drag.hold(15);
	const shut = drag.frames.length;
	await drag.to(...waver(50));
	expect(flips(drag.frames.slice(shut - 1))).toBe(0);
	expect(drag.frames.at(-1)?.collapsed).toBe(true);

	await drag.to(...path(46, 80));
	await drag.hold(15);
	const open = drag.frames.length;
	await drag.to(...waver(75));
	expect(flips(drag.frames.slice(open - 1))).toBe(0);
	expect(drag.frames.at(-1)?.collapsed).toBe(false);
	await drag.up();
});

test('within the limits the line stays on the pointer, and toward collapse it resists at 0.3 of its travel', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 220 });
	const drag = recorder();
	const content = panel().element().firstElementChild as HTMLElement;

	await drag.down();
	await drag.to(...path(150, 230), ...path(230, 100));
	for (const frame of drag.frames)
		expect(Math.abs(frame.line - frame.pointer)).toBeLessThanOrEqual(1);

	const resisting = drag.frames.length;
	await drag.to(...path(100, 56));
	for (const frame of drag.frames.slice(resisting)) {
		const requested = 150 - (frame.pointer - drag.frames[0].pointer);
		expect(frame.width).toBeCloseTo(100 - 0.3 * (100 - requested), 0);
		expect(frame.collapsed).toBe(false);
	}
	// The content fades toward 0.6 as a preview of the collapse.
	const opacity = Number(getComputedStyle(content).opacity);
	expect(opacity).toBeLessThan(0.7);
	expect(opacity).toBeGreaterThanOrEqual(0.6);

	await drag.up();
	await drag.hold(20);
	expect(drag.frames.at(-1)?.width).toBe(100);
	expect(getComputedStyle(content).opacity).toBe('1');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '100');
});

test('past either limit the edge stretches up to 12px, the cursor points back, and the release springs it to the limit', async () => {
	await render(ResizableHarness, { duration: 220 });
	const drag = recorder();

	await drag.down();
	await drag.to(...path(150, 310));
	expect(drag.frames.at(-1)?.width).toBeCloseTo(262, 0);
	expect(overlay()?.dataset.limit).toBe('e');
	expect(getComputedStyle(overlay()!).cursor).toBe('e-resize');
	const released = drag.frames.length;
	await drag.up();
	await drag.hold(20);
	const back = drag.frames.slice(released - 1);
	expect(back.at(-1)?.width).toBe(250);
	expect(largestStep(back)).toBeLessThanOrEqual(40);
	expect(back.some((frame) => frame.width > 250.5 && frame.width < 261.5)).toBe(true);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '250');
	expect(overlay()).toBeNull();

	const low = recorder();
	await low.down();
	await low.to(...path(250, 40, 8));
	expect(low.frames.at(-1)?.width).toBeCloseTo(88, 0);
	expect(overlay()?.dataset.limit).toBe('w');
	await low.up();
	await low.hold(20);
	expect(low.frames.at(-1)?.width).toBe(100);
	expect(low.frames.slice(-20).some((frame) => frame.width > 88.5 && frame.width < 99.5)).toBe(
		true
	);
});

test('a click on the handle of a collapsed panel expands it on the expand spring, and a press that does not move changes nothing', async () => {
	const onCollapsedChange = vi.fn();
	const onSizeChange = vi.fn();
	await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		duration: 220,
		onCollapsedChange,
		onSizeChange
	});
	const node = handle().element();
	const panelNode = panel().element();

	const click = recorder(node, panelNode as HTMLElement);
	await click.down();
	const start = performance.now();
	click.send('pointerup');
	const read = () => ({ width: width(panelNode), state: (panelNode as HTMLElement).dataset.state });
	const seen = await sample(start, read, (now) => now.state === 'expanded');
	// The expand spring: the panel duration, or 1.6ms a pixel for a long travel, as here.
	expectTimed(seen, 'expanding', 'expanded', 1.6 * 150);
	const widest = Math.max(...seen.map(({ value }) => value.width));
	expect(widest).toBeGreaterThanOrEqual(150);
	expect(widest).toBeLessThan(151.5);
	expect(width(panelNode)).toBe(150);
	expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(false);

	// On an open panel a click does nothing.
	const drag = recorder(node, panelNode as HTMLElement);
	await drag.down();
	await drag.up();
	await drag.hold(3);
	expect(width(panelNode)).toBe(150);
	expect(onSizeChange).not.toHaveBeenCalled();
	expect(onCollapsedChange).toHaveBeenCalledTimes(1);
});

for (const [direction, order, dir] of [
	['horizontal', 'end', 'ltr'],
	['horizontal', 'start', 'ltr'],
	['vertical', 'end', 'ltr'],
	['vertical', 'start', 'ltr'],
	['horizontal', 'end', 'rtl']
] as const) {
	test(`dragged out of a collapsed ${direction} panel at the ${order}, ${dir}, the panel peeks at 0.3 of the pointer's travel with the pill on its edge, and springs shut when released short of opening`, async () => {
		await render(ResizableHarness, {
			direction,
			order,
			dir,
			collapsible: true,
			collapsed: true,
			duration: 220
		});
		const node = handle().element();
		const panelNode = panel().element() as HTMLElement;
		const vertical = node.getAttribute('aria-orientation') === 'horizontal';
		const pill = () => parseFloat(getComputedStyle(node, '::after')[vertical ? 'width' : 'height']);
		const points = path(0, 64, 4);
		const drag = recorder(node, panelNode);

		await drag.down();
		await drag.to(...points);
		const moving = drag.frames.slice(1);
		expect(moving[1].width).toBeGreaterThan(0);
		for (const [index, frame] of moving.entries()) {
			expect(frame.width, `frame ${index}`).toBeCloseTo(0.3 * points[index], 0);
			expect(frame.collapsed).toBe(true);
		}
		expect(Math.abs(gap(node, panelNode))).toBeLessThanOrEqual(0.5);
		expect(node.hasAttribute('data-collapsed')).toBe(true);
		expect(pill()).toBeGreaterThan(28);

		const released = drag.frames.length;
		await drag.up();
		await drag.hold(20);
		const back = drag.frames.slice(released - 1);
		expect(back.at(-1)?.width).toBe(0);
		expect(back.at(-1)?.collapsed).toBe(true);
		expect(largestStep(back)).toBeLessThanOrEqual(40);
		expect(pill()).toBe(28);
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	});
}

test('dragged past three quarters of the minimum, a peeking panel springs open and then follows the pointer', async () => {
	const onCollapsedChange = vi.fn();
	await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		duration: 220,
		onCollapsedChange
	});
	const node = handle().element();
	const drag = recorder(node, panel().element() as HTMLElement);

	await drag.down();
	await drag.to(...path(0, 120, 6));
	expect(drag.frames.at(-1)?.collapsed).toBe(false);
	expect(node.hasAttribute('data-collapsed')).toBe(false);
	await drag.to(...path(120, 170, 4));
	await drag.hold(20);
	await drag.to(...path(170, 180, 2));
	for (const frame of drag.frames.slice(-5)) {
		expect(Math.abs(frame.line - frame.pointer)).toBeLessThanOrEqual(1);
	}
	expect(largestStep(drag.frames)).toBeLessThanOrEqual(40);
	await drag.up();
	expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(false);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '180');
});

test('past the expand point the edge catches up with the pointer within about 120ms, and then follows it within 1px', async () => {
	await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		minSize: 60,
		duration: 220
	});
	const drag = recorder();

	await drag.down();
	await drag.to(...path(0, 44, 4));
	expect(drag.frames.at(-1)?.collapsed).toBe(true);
	const crossed = drag.frames.length;
	const start = drag.frames.at(-1)!.time;
	await drag.to(70, ...path(72, 110, 2));
	const after = drag.frames.slice(crossed);
	expect(after[0].collapsed).toBe(false);
	const caught = after.findIndex((frame) => Math.abs(frame.line - frame.pointer) <= 1);
	expect(caught).toBeGreaterThanOrEqual(0);
	expect(after[caught].time - start).toBeLessThanOrEqual(160);
	for (const [index, frame] of after.slice(caught).entries()) {
		expect(Math.abs(frame.line - frame.pointer), `frame ${index}`).toBeLessThanOrEqual(1);
	}
	expect(largestStep(drag.frames)).toBeLessThanOrEqual(40);
	await drag.up();
});

test('dragged out of collapsed with the mouse, the content fills the panel in every frame while the pointer moves', async () => {
	await render(ResizableHarness, { collapsible: true, collapsed: true, duration: 600 });
	const panelNode = panel().element();
	const content = panelNode.querySelector('[data-slot="resizable-panel-content"]')!;
	const frames: { state: string; width: number; covered: number; opacity: number }[] = [];
	let recording = true;
	const sample = () => {
		const outer = box(panelNode);
		const inner = box(content);
		frames.push({
			state: panelNode.getAttribute('data-state') ?? '',
			width: outer.width,
			covered: Math.min(outer.right, inner.right) - Math.max(outer.left, inner.left),
			opacity: Number(getComputedStyle(content).opacity)
		});
		if (recording) requestAnimationFrame(sample);
	};
	requestAnimationFrame(sample);

	await press(handle().element());
	for (const px of path(20, 220, 20)) await dragTo(400 - px);
	recording = false;
	const open = frames.filter((frame) => frame.width > 101);
	expect(open.some((frame) => frame.state === 'expanding')).toBe(true);
	for (const [index, frame] of open.entries()) {
		expect(frame.covered, `frame ${index}`).toBeGreaterThanOrEqual(frame.width - 1);
		expect(frame.opacity, `frame ${index}`).toBe(1);
	}
	await commands.mouse({ button: 'up' });
});
