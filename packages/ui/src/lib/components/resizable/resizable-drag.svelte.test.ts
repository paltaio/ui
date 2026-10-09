import { tick, type ComponentProps } from 'svelte';
import { expect, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	panel,
	fill,
	group,
	state,
	box,
	width,
	mouse,
	press,
	near,
	overlay,
	userSelect,
	dragTo,
	type Frame,
	recorder,
	path,
	largestStep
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

test('dragging the handle resizes the panel under the pointer, within its minimum, its maximum, and the room the other panel leaves', async () => {
	const onSizeChange = vi.fn();
	await render(ResizableHarness, { onSizeChange, maxSize: 300, fillMin: 120 });
	const node = handle().element();
	const panelNode = panel().element();

	// The line takes one pixel and the hit area reaches past it without taking room.
	expect(width(node)).toBe(1);
	expect(parseFloat(getComputedStyle(node, '::before').width)).toBeGreaterThanOrEqual(8);
	expect(width(fill().element()) + width(node) + width(panelNode)).toBe(401);

	// Pressed 4px off the line, over the panel, the drag still starts.
	await press(node, 4);
	await expect.element(handle()).toHaveAttribute('data-dragging', '');
	await dragTo(250.25 + 4 - 50);
	await near(() => width(panelNode), 200);

	// The panel that fills keeps its 120px minimum, which stops the panel short of its maximum.
	await dragTo(10);
	await expect.poll(() => width(panelNode)).toBe(280);
	expect(width(fill().element())).toBe(120);

	await dragTo(395);
	await expect.poll(() => width(panelNode)).toBe(100);
	expect(onSizeChange).not.toHaveBeenCalled();

	await commands.mouse({ button: 'up' });
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	expect(onSizeChange).toHaveBeenCalledExactlyOnceWith(100);
});

test('a drag below half the minimum collapses the panel, and only a drag past three quarters of it expands it again', async () => {
	const onCollapsedChange = vi.fn();
	const onSizeChange = vi.fn();
	await render(ResizableHarness, { collapsible: true, onCollapsedChange, onSizeChange });
	const panelNode = panel().element();

	// Under reduced motion the edge holds at the minimum instead of resisting.
	await press(handle().element());
	await dragTo(250.25 + 60);
	await expect.poll(() => width(panelNode)).toBe(100);
	await expect.element(panel()).toHaveAttribute('data-state', 'resizing');

	// Collapsed while the pointer is down, it peeks at 0.3 of the pointer's distance from its edge.
	await dragTo(250.25 + 110);
	await expect.element(panel()).toHaveAttribute('data-state', 'peeking');
	await near(() => width(panelNode), 12);
	expect(panelNode.getAnimations()).toEqual([]);

	await dragTo(250.25 - 20);
	await expect.element(panel()).toHaveAttribute('data-state', 'resizing');
	await near(() => width(panelNode), 170);

	await dragTo(250.25 + 120);
	await expect.element(panel()).toHaveAttribute('data-state', 'peeking');
	// The drag commits once, at the release.
	expect(onCollapsedChange).not.toHaveBeenCalled();
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
	await commands.mouse({ button: 'up' });
	expect(panelNode.getAnimations()).toEqual([]);
	expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(true);
	// Collapsed, the panel keeps the size it had when the drag began.
	expect(onSizeChange).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('unset collapsed sheet closed');

	// The line sits at the end of the group. Dragged out to 60px it stays shut; past 75px it opens
	// at its minimum.
	await press(handle().element());
	await dragTo(400.25 - 60);
	await tick();
	await expect.element(panel()).toHaveAttribute('data-state', 'peeking');
	await dragTo(400.25 - 80);
	await expect.element(panel()).toHaveAttribute('data-state', 'resizing');
	await expect.poll(() => width(panelNode)).toBe(100);
	await commands.mouse({ button: 'up' });
	expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
	expect(onSizeChange).toHaveBeenCalledExactlyOnceWith(100);
});

test('a double-click on the handle restores the default size, and a collapsed panel opens on the first click', async () => {
	const onSizeChange = vi.fn();
	const onCollapsedChange = vi.fn();
	const { rerender } = await render(ResizableHarness, {
		size: 220,
		collapsible: true,
		onSizeChange,
		onCollapsedChange
	});
	expect(width(panel().element())).toBe(220);

	await userEvent.dblClick(handle());
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
	expect(width(panel().element())).toBe(150);
	expect(onSizeChange).toHaveBeenCalledExactlyOnceWith(150);

	await rerender({ size: 200, collapsed: true });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	// On a collapsed panel the first click already opens it at its size, which moves the handle
	// away from the pointer; a double-click there restores the default.
	await userEvent.dblClick(handle());
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(width(panel().element())).toBe(200);
	expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(false);
	await userEvent.dblClick(handle());
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
	expect(width(panel().element())).toBe(150);
	expect(onSizeChange).toHaveBeenLastCalledWith(150);
});

test('while the handle drags, a layer over the viewport shows the resize cursor and keeps text from being selected, and the page keeps its own styles', async () => {
	await render(ResizableHarness, { maxSize: null });
	const log = page.getByTestId('log').element();
	const button = page.getByRole('button', { name: 'Details' }).element();
	const elements = [document.documentElement, document.body, log, button];
	const cursors = elements.map((element) => getComputedStyle(element).cursor);
	document.getSelection()?.removeAllRanges();
	expect(getComputedStyle(log).cursor).toBe('auto');
	expect(overlay()).toBeNull();

	await press(handle().element());
	await mouse(log, 4, 4);
	await dragTo(200);
	await expect.element(handle()).toHaveAttribute('data-dragging', '');
	const layer = overlay();
	expect(layer).not.toBeNull();
	expect(document.querySelectorAll('[data-slot="resizable-overlay"]')).toHaveLength(1);
	expect(getComputedStyle(layer!).cursor).toBe('col-resize');
	expect(userSelect(layer!)).toBe('none');
	const text = box(log);
	expect(document.elementFromPoint(text.left + 4, text.top + 4)).toBe(layer);
	expect(document.elementFromPoint(innerWidth - 1, innerHeight - 1)).toBe(layer);
	expect(document.getSelection()?.toString()).toBe('');
	expect(elements.map((element) => getComputedStyle(element).cursor)).toEqual(cursors);
	expect(userSelect(log)).not.toBe('none');

	await commands.mouse({ button: 'up' });
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	expect(overlay()).toBeNull();
	expect(document.getSelection()?.toString()).toBe('');
	expect(getComputedStyle(log).cursor).toBe('auto');
});

test('held at a limit, the layer shows the cursor that points the one way the handle can still move, mirrored in right-to-left text', async () => {
	const cases: [ComponentProps<typeof ResizableHarness>, string, string][] = [
		[{}, 'e', 'w'],
		[{ dir: 'rtl' }, 'w', 'e'],
		[{ direction: 'vertical' }, 's', 'n']
	];
	for (const [props, high, low] of cases) {
		const screen = await render(ResizableHarness, { duration: 220, ...props });
		const resize = props.direction === 'vertical' ? 'row-resize' : 'col-resize';
		const cursor = () => getComputedStyle(overlay()!).cursor;
		const drag = recorder();
		await drag.down();
		await drag.to(...path(150, 200, 10));
		expect(cursor()).toBe(resize);
		await drag.to(...path(200, 300, 10));
		expect(cursor()).toBe(`${high}-resize`);
		await drag.to(...path(300, 50, 10));
		expect(cursor()).toBe(`${low}-resize`);
		await drag.to(...path(50, 150, 10));
		expect(cursor()).toBe(resize);
		await drag.up();
		expect(overlay()).toBeNull();
		await screen.unmount();
	}
});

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

	await handle().click();
	await expect.element(panel()).toHaveAttribute('data-state', 'expanding');
	await expect.poll(() => panelNode.getAnimations().length).toBe(1);
	// The expand spring: the panel duration, or longer for a long travel.
	expect(panelNode.getAnimations()[0].effect?.getComputedTiming().duration).toBeGreaterThanOrEqual(
		220
	);
	await expect.poll(() => width(panelNode)).toBe(150);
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

test('right and middle presses start no drag, a second pointer is ignored, and a window blur ends the drag', async () => {
	const onSizeChange = vi.fn();
	await render(ResizableHarness, { onSizeChange });
	const drag = recorder();

	for (const button of [1, 2]) {
		drag.send('pointerdown', button);
		await tick();
		await expect.element(handle()).not.toHaveAttribute('data-dragging');
	}

	await drag.down();
	await expect.element(handle()).toHaveAttribute('data-dragging', '');
	await drag.to(170);
	handle()
		.element()
		.dispatchEvent(
			new PointerEvent('pointermove', {
				bubbles: true,
				pointerId: 2,
				pointerType: 'touch',
				clientX: 10,
				clientY: 10
			})
		);
	await drag.hold(2);
	expect(width(panel().element())).toBeCloseTo(170, 0);
	expect(overlay()).not.toBeNull();

	window.dispatchEvent(new Event('blur'));
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	expect(overlay()).toBeNull();
	expect(onSizeChange).toHaveBeenCalledExactlyOnceWith(170);
	await drag.to(200);
	expect(width(panel().element())).toBe(170);
});

test('a cancelled pointer ends the drag where it is and removes the layer, and the handle takes no touch gestures', async () => {
	await render(ResizableHarness, { iframe: true });
	expect(getComputedStyle(handle().element()).touchAction).toBe('none');
	const drag = recorder();
	await drag.down();
	await drag.to(180);
	expect(overlay()).not.toBeNull();
	drag.send('pointercancel');
	await drag.hold(2);
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '180');
	expect(overlay()).toBeNull();
});

test('a frame in a panel takes no pointer moves during a drag, and the panel follows the pointer over it', async () => {
	await render(ResizableHarness, { iframe: true });
	const frame = page.getByTitle('Preview').element();
	const area = box(frame);
	const center = () => document.elementFromPoint(area.left + 20, area.top + area.height / 2);
	expect(center()).toBe(frame);

	await press(handle().element());
	await dragTo(200);
	expect(center()).toBe(overlay());
	await mouse(frame, 180, area.height / 2);
	await near(() => width(panel().element()), 400 - (area.left - box(group().element()).left + 180));
	await mouse(frame, 20, area.height / 2);
	await near(() => width(panel().element()), 250);
	await commands.mouse({ button: 'up' });
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	expect(overlay()).toBeNull();
	expect(center()).toBe(frame);
});

test('a pointer released outside the frame, or a pointer capture lost mid-drag, ends the drag where it is', async () => {
	await render(ResizableHarness);
	const node = handle().element() as HTMLElement;
	let pointerId = 0;
	node.addEventListener('pointerdown', (event) => (pointerId = event.pointerId));

	await press(node);
	await dragTo(220);
	await commands.mouse({
		to: { selector: page.elementLocator(group().element()).selector, x: -0.5, y: 0.5 }
	});
	await expect.element(handle()).toHaveAttribute('data-dragging', '');
	await commands.mouse({ button: 'up' });
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '250');

	await press(node);
	await dragTo(220);
	await near(() => width(panel().element()), 180);
	expect(overlay()).not.toBeNull();
	node.releasePointerCapture(pointerId);
	// Engines report the lost capture before the next pointer event at the latest.
	await dragTo(200);
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	expect(overlay()).toBeNull();
	await commands.mouse({ button: 'up' });
	expect(width(panel().element())).toBe(Number(node.getAttribute('aria-valuenow')));
	expect(Math.abs(width(panel().element()) - 180)).toBeLessThanOrEqual(1);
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

test('under reduced motion a drag out of a collapsed panel still moves the edge with the pointer, and it opens at its minimum past three quarters of it', async () => {
	await render(ResizableHarness, { collapsible: true, collapsed: true });
	const drag = recorder();
	await drag.down();
	await drag.to(20, 40);
	expect(drag.frames.at(-1)?.width).toBeCloseTo(12, 0);
	expect(panel().element().getAnimations()).toEqual([]);
	await drag.to(70);
	expect(drag.frames.at(-1)?.collapsed).toBe(true);
	await drag.to(80);
	expect(drag.frames.at(-1)).toMatchObject({ width: 100, collapsed: false });
	await drag.up();
});
