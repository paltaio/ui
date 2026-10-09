import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import ResizableLayout from './ResizableLayout.test.svelte';
import {
	handle,
	inner,
	panel,
	fill,
	group,
	state,
	sheet,
	box,
	width,
	height,
	focusHandle,
	mouse,
	press,
	near,
	line,
	overlay,
	userSelect,
	recorder,
	path,
	rendersState
} from './resizable.test.utils.js';

/** The handle of the layout harness named after the panel `name`. */
const handleOf = (name: string) => page.getByRole('separator', { name: `Resize ${name}` });

/** Presses a handle of a horizontal group and moves the mouse `by` pixels to the right. */
async function dragBy(separator: Element, by: number) {
	const start = box(separator).left - box(group().element()).left + 0.25;
	await press(separator);
	await mouse(group().element(), start + by, 150);
}

const filled = () =>
	[...group().element().children].reduce((total, child) => total + width(child), 0);

test('below the breakpoint the panel is a sheet from the end edge, and the panel that fills takes the group', async () => {
	const { width: viewportWidth, height: viewportHeight } = {
		width: innerWidth,
		height: innerHeight
	};
	onTestFinished(() => page.viewport(viewportWidth, viewportHeight));
	await page.viewport(390, 844);
	const onSheetOpenChange = vi.fn();
	await render(ResizableHarness, { breakpoint: '600px', onSheetOpenChange });

	expect(panel().query()).toBeNull();
	expect(handle().query()).toBeNull();
	expect(width(fill().element())).toBe(401);

	await page.getByRole('button', { name: 'Details' }).click();
	await expect.element(sheet()).toBeVisible();
	const dialog = sheet().element();
	expect(dialog.matches(':modal')).toBe(true);
	expect(dialog.getAttribute('data-side')).toBe('end');
	expect(box(dialog).right).toBe(innerWidth);
	await expect.element(sheet().getByTestId('details')).toBeVisible();
	await expect.element(state()).toHaveTextContent('unset expanded sheet open');

	await userEvent.keyboard('{Escape}');
	await expect.element(sheet()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('unset expanded sheet closed');
	expect(onSheetOpenChange.mock.calls).toEqual([[false]]);

	// Growing past the breakpoint closes an open sheet and puts the panel back in the group.
	await page.getByRole('button', { name: 'Details' }).click();
	await expect.element(sheet()).toBeVisible();
	await page.viewport(800, 600);
	await expect.element(sheet()).not.toBeInTheDocument();
	await expect.element(panel()).toBeVisible();
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
	expect(width(panel().element())).toBe(150);
	await expect.element(state()).toHaveTextContent('unset expanded sheet closed');
	expect(onSheetOpenChange).toHaveBeenLastCalledWith(false);
});

test('a vertical group nests in a panel of a horizontal one, and each handle resizes only its own panel', async () => {
	await render(ResizableHarness, { nested: true });
	const terminal = page.getByTestId('terminal').element();
	const editor = page.getByTestId('editor').element();

	await expect.element(inner()).toHaveAttribute('aria-orientation', 'horizontal');
	await expect.element(inner()).toHaveAttribute('aria-controls', terminal.id);
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '40');
	expect(height(terminal)).toBeCloseTo(301 * 0.4, 1);
	expect(height(editor) + 1 + height(terminal)).toBeCloseTo(301, 1);
	const terminalHeight = height(terminal);

	focusHandle();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '166');
	expect(width(terminal)).toBe(234);
	expect(height(terminal)).toBe(terminalHeight);
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '40');

	(inner().element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowUp}');
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '42');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '166');

	await press(inner().element());
	const top = box(inner().element()).top - box(group().element()).top;
	await mouse(group().element(), 100, top + 0.25 + 30);
	await commands.mouse({ button: 'up' });
	// Engines lay out in fractions of a pixel of their own, so the percent varies in its decimals.
	await expect
		.poll(() => Number(inner().element().getAttribute('aria-valuenow')))
		.toBeCloseTo(32.03, 0);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '166');
});

test('where the hit areas of a nested handle and the outer one meet, the nested handle takes the pointer', async () => {
	await render(ResizableHarness, { nested: true });
	const outer = handle().element();
	const nested = inner().element();
	const line = box(nested);
	const middle = line.top + line.height / 2;

	expect(document.elementFromPoint(box(outer).left - 2, middle)).toBe(nested);
	expect(document.elementFromPoint(box(outer).left - 2, middle - 40)).toBe(outer);
	expect(document.elementFromPoint(line.left + 40, middle)).toBe(nested);
});

for (const direction of ['horizontal', 'vertical'] as const) {
	test(`nested in a ${direction} group, the inner panel keeps its size at its maximum and collapsed in every frame of an outer drag`, async () => {
		await render(ResizableHarness, { nested: true, direction, heavy: true, duration: 220 });
		const terminal = page.getByTestId('terminal').element();
		const innerGroup = page.getByTestId('inner').element();
		const across = direction === 'horizontal' ? height : width;
		const outerDrag = async () => {
			const sizes: number[] = [];
			const drag = recorder();
			await drag.down();
			for (const px of [...path(150, 250, 10), ...path(250, 100, 10)]) {
				await drag.to(px);
				const parts = [...innerGroup.children].reduce((sum, child) => sum + across(child), 0);
				expect(parts).toBeCloseTo(across(innerGroup), 1);
				sizes.push(across(terminal));
			}
			await drag.up();
			await drag.hold(3);
			return sizes;
		};

		(inner().element() as HTMLElement).focus();
		await userEvent.keyboard('{End}');
		await expect.poll(() => terminal.getAnimations().length).toBe(0);
		await expect.element(inner()).toHaveAttribute('aria-valuenow', '80');
		for (const size of await outerDrag()) expect(size).toBeCloseTo(across(innerGroup) * 0.8, 0);

		(inner().element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => terminal.getAnimations().length).toBe(0);
		for (const size of await outerDrag()) expect(size).toBe(0);
		await expect.element(page.getByTestId('terminal')).toHaveAttribute('data-state', 'collapsed');
	});
}

for (const [direction, nested] of [
	['horizontal', false],
	['vertical', false],
	['horizontal', true],
	['vertical', true]
] as const) {
	test(`with content of a large intrinsic size, a ${nested ? 'nested ' : ''}panel in a ${direction} group shows the size it asks for in every frame, down to its minimum, collapsed, and back`, async () => {
		await render(ResizableHarness, {
			direction,
			nested,
			heavy: true,
			collapsible: true,
			duration: 220,
			fillMin: 120
		});
		const node = (nested ? inner() : handle()).element();
		const panelNode = page.getByTestId(nested ? 'terminal' : 'panel').element() as HTMLElement;
		const vertical = node.getAttribute('aria-orientation') === 'horizontal';
		const along = () => (vertical ? height(panelNode) : width(panelNode));
		const from = along();
		const min = nested
			? 0.2 * (vertical ? height(node.parentElement!) : width(node.parentElement!))
			: 100;
		const drag = recorder(node, panelNode);

		await drag.down();
		await drag.to(...path(from, min, 6));
		expect(along()).toBeCloseTo(min, 0);
		await drag.to(...path(min, min * 0.4, 6));
		await drag.hold(20);
		expect(along()).toBeCloseTo(0.3 * min * 0.4, 0);
		expect(panelNode.dataset.state).toBe('peeking');
		await drag.to(...path(min * 0.4, from, 6));
		await drag.hold(25);
		expect(along()).toBeCloseTo(from, 0);
		await drag.up();
		rendersState(drag.frames);

		// Collapsed and expanded from the keyboard, it reaches 0 and comes back.
		(node as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => panelNode.getAnimations().length).toBe(0);
		await expect.poll(along).toBe(0);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => Math.abs(along() - from)).toBeLessThanOrEqual(0.5);
	});
}

test('with three panels, each handle resizes its own panel, and the panels and lines fill the group exactly', async () => {
	await render(ResizableHarness, { three: true, duration: 220 });
	const start = page.getByTestId('start').element() as HTMLElement;
	const end = panel().element() as HTMLElement;
	const middle = fill().element();
	const startHandle = page.getByRole('separator', { name: 'Resize start' }).element();
	const sum = () => width(start) + width(middle) + width(end) + 2;

	expect(sum()).toBeCloseTo(401, 1);
	const right = recorder(handle().element(), end);
	await right.down();
	await right.to(...path(150, 220, 10));
	await right.up();
	await right.hold(3);
	expect(width(end)).toBe(220);
	expect(width(start)).toBe(80);
	expect(sum()).toBeCloseTo(401, 1);

	const left = recorder(startHandle, start);
	await left.down();
	await left.to(...path(80, 130, 10));
	await left.up();
	await left.hold(3);
	expect(width(start)).toBe(130);
	expect(width(end)).toBe(220);
	expect(sum()).toBeCloseTo(401, 1);
	await expect
		.element(page.getByRole('separator', { name: 'Resize start' }))
		.toHaveAttribute('aria-valuenow', '130');
});

test('between two panels that fill, the handle before a sized panel resizes it, and the handle after it is a plain line', async () => {
	await render(ResizableLayout);
	const sized = page.getByTestId('b').element();
	await expect.element(handleOf('b')).toHaveAttribute('aria-controls', sized.id);
	await expect.element(handleOf('c')).not.toHaveAttribute('aria-controls');
	await expect.element(handleOf('c')).not.toHaveAttribute('tabindex');

	// The panel is on the right of its handle: Left grows it, and a drag to the right shrinks it.
	(handleOf('b').element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(handleOf('b')).toHaveAttribute('aria-valuenow', '116');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(handleOf('b')).toHaveAttribute('aria-valuenow', '100');
	await dragBy(handleOf('b').element(), 30);
	await near(() => width(sized), 70);
	await commands.mouse({ button: 'up' });
	await expect.element(handleOf('b')).toHaveAttribute('aria-valuenow', '70');
	expect(filled()).toBeCloseTo(401, 1);
});

test('after a panel that fills, two sized panels in a row each take the handle before them', async () => {
	await render(ResizableLayout, { last: 'sized' });
	for (const name of ['b', 'c']) {
		const sized = page.getByTestId(name).element();
		await expect.element(handleOf(name)).toHaveAttribute('aria-controls', sized.id);
		(handleOf(name).element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(handleOf(name)).toHaveAttribute('aria-valuenow', '116');
		expect(width(sized)).toBe(116);
		await dragBy(handleOf(name).element(), 20);
		await near(() => width(sized), 96);
		await commands.mouse({ button: 'up' });
		await expect.element(handleOf(name)).toHaveAttribute('aria-valuenow', '96');
	}
	expect(width(page.getByTestId('b').element())).toBe(96);
	expect(filled()).toBeCloseTo(401, 1);
});

test('a panel and handle rendered later between others take their place in the group: each handle keeps its panel, and a collapsed panel at the end keeps the edge', async () => {
	const { rerender } = await render(ResizableLayout, { last: 'sized', collapsed: true });
	await expect.element(handleOf('c')).toHaveAttribute('data-edge', 'end');

	await rerender({ middle: true });
	for (const name of ['b', 'm', 'c']) {
		const sized = page.getByTestId(name).element();
		await expect.element(handleOf(name)).toHaveAttribute('aria-controls', sized.id);
	}
	await expect.element(handleOf('c')).toHaveAttribute('data-edge', 'end');
	expect(line(handleOf('c').element())).toBe('rgba(0, 0, 0, 0)');
	(handleOf('m').element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(handleOf('m')).toHaveAttribute('aria-valuenow', '96');
	expect(width(page.getByTestId('m').element())).toBe(96);
	expect(filled()).toBeCloseTo(401, 1);

	await rerender({ middle: false });
	await expect
		.element(handleOf('c'))
		.toHaveAttribute('aria-controls', page.getByTestId('c').element().id);
	await expect.element(handleOf('c')).toHaveAttribute('data-edge', 'end');
});

test('collapsible panels at both ends collapse into pills at both edges, and the panel between takes the group', async () => {
	await render(ResizableHarness, {
		three: true,
		startCollapsed: true,
		collapsible: true,
		collapsed: true
	});
	const startHandle = page.getByRole('separator', { name: 'Resize start' });
	await expect.element(startHandle).toHaveAttribute('data-edge', 'start');
	await expect.element(handle()).toHaveAttribute('data-edge', 'end');
	expect(width(fill().element())).toBe(399);
	expect(getComputedStyle(startHandle.element(), '::after').left).toBe('2px');
	expect(getComputedStyle(handle().element(), '::after').right).toBe('2px');
});

test('when the group shrinks, panels keep their share or their size within the group, with no gap and no overflow, and a collapsed panel stays collapsed', async () => {
	const pixels = await render(ResizableHarness, { fillMin: 100 });
	const total = () => width(fill().element()) + 1 + width(panel().element());
	await pixels.rerender({ width: 301 });
	expect(total()).toBeCloseTo(301, 1);
	expect(width(panel().element())).toBe(150);
	// Below what both minimums need, the panel that fills keeps its minimum and the other gives way.
	await pixels.rerender({ width: 221 });
	expect(width(fill().element())).toBe(100);
	expect(width(panel().element())).toBe(120);
	expect(total()).toBeCloseTo(221, 1);
	await pixels.rerender({ width: 181 });
	expect(width(fill().element())).toBe(100);
	expect(width(panel().element())).toBe(80);
	expect(box(panel().element()).right).toBeCloseTo(box(group().element()).right, 1);
	await pixels.rerender({ width: 401 });
	expect(width(panel().element())).toBe(150);
	await pixels.unmount();

	const percent = await render(ResizableHarness, {
		unit: '%',
		defaultSize: 30,
		minSize: 10,
		maxSize: 60,
		collapsible: true
	});
	await percent.rerender({ width: 201 });
	expect(width(panel().element())).toBeCloseTo(201 * 0.3, 1);
	await percent.rerender({ collapsed: true, width: 301 });
	expect(width(panel().element())).toBe(0);
	await percent.rerender({ width: 401 });
	expect(width(panel().element())).toBe(0);
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
});

test('in development, a default size out of range warns, and the panel starts at the nearest limit', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(ResizableHarness, { defaultSize: 400 });
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('defaultSize 400');
	expect(width(panel().element())).toBe(250);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '250');
});

test('in development, percent default sizes that add up to more than 100 warn, and the panels shrink to fit', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(ResizableHarness, {
		three: true,
		unit: '%',
		defaultSize: 30,
		minSize: 10,
		maxSize: 60
	});
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('add up to 110');
	const parts = [...group().element().children].map(width);
	expect(parts.reduce((sum, part) => sum + part, 0)).toBeCloseTo(401, 1);
	expect(box(panel().element()).right).toBeCloseTo(box(group().element()).right, 1);
});

test('while one pointer drags a handle, a press on another handle of the group starts nothing, and the panels fill the group in every frame', async () => {
	await render(ResizableHarness, { three: true, duration: 220 });
	const startHandle = page.getByRole('separator', { name: 'Resize start' }).element();
	const children = [...group().element().children];
	const sum = () => children.reduce((total, child) => total + width(child), 0);
	const drag = recorder();
	const line = box(startHandle);
	const second = (type: string, x: number) =>
		startHandle.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				pointerId: 2,
				pointerType: 'touch',
				button: 0,
				buttons: type === 'pointerup' ? 0 : 1,
				clientX: x,
				clientY: line.top + 150
			})
		);

	await drag.down();
	second('pointerdown', line.left + 0.5);
	await tick();
	await expect
		.element(page.getByRole('separator', { name: 'Resize start' }))
		.not.toHaveAttribute('data-dragging');
	const sums: number[] = [];
	for (const [index, px] of path(150, 240, 6).entries()) {
		second('pointermove', line.left + 0.5 + (index + 1) * 6);
		await drag.to(px);
		sums.push(sum());
	}
	second('pointerup', line.left + 100);
	await drag.up();
	await drag.hold(3);
	for (const total of sums) expect(total).toBeCloseTo(401, 1);
	expect(startHandle.getAttribute('aria-valuenow')).toBe('80');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '240');
});

test('a drag on one handle that starts while another springs back after its release keeps the panel that fills free of its minimum until it ends', async () => {
	await render(ResizableHarness, { three: true, duration: 220, fillMin: 100 });
	const startHandle = page.getByRole('separator', { name: 'Resize start' }).element();
	const start = page.getByTestId('start').element() as HTMLElement;
	const minimum = () =>
		(fill().element() as HTMLElement).style.getPropertyValue('--palta-resizable-min');
	expect(minimum()).toBe('100px');

	// Stretched past the room the panel that fills leaves, the end panel springs back on release.
	const right = recorder();
	await right.down();
	await right.to(...path(150, 300, 10));
	await right.up();
	await expect.element(panel()).toHaveAttribute('data-state', 'resizing');

	const left = recorder(startHandle, start);
	await left.down();
	await left.to(...path(80, 100, 5));
	await left.hold(20);
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	// The start panel stretches past its room, and the panel that fills gives way, not the end panel.
	expect(minimum()).toBe('');
	expect(width(panel().element())).toBe(219);
	expect(width(fill().element())).toBeLessThan(100);
	await left.up();
	await left.hold(20);
	expect(minimum()).toBe('100px');
});

test('unmounted while the release springs, the handle leaves no window listener or frame callback behind', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const added = vi.spyOn(window, 'addEventListener');
	const removed = vi.spyOn(window, 'removeEventListener');
	const frames = vi.spyOn(window, 'requestAnimationFrame');
	const screen = await render(ResizableHarness, { collapsible: true, duration: 220 });
	const drag = recorder();
	await drag.down();
	await drag.to(...path(150, 30, 10));
	await drag.up();
	expect(panel().element().getAttribute('data-state')).toBe('collapsing');
	await screen.unmount();
	const blur = (spy: typeof added) => spy.mock.calls.filter(([type]) => type === 'blur').length;
	expect(blur(added)).toBe(1);
	expect(blur(removed)).toBe(1);
	const scheduled = frames.mock.calls.length;
	await new Promise(requestAnimationFrame);
	await new Promise(requestAnimationFrame);
	// Only the two frames awaited here, none from the handle.
	expect(frames.mock.calls.length - scheduled).toBe(2);
});

test('a panel added to the group during a drag leaves the drag on its panel, and the panels fill the group', async () => {
	const { rerender } = await render(ResizableHarness, { duration: 220 });
	const sum = () =>
		[...group().element().children].reduce((total, child) => total + width(child), 0);
	const drag = recorder();
	await drag.down();
	await drag.to(...path(150, 180, 6));
	await rerender({ three: true });
	await drag.hold(1);
	expect(sum()).toBeCloseTo(401, 1);
	await drag.to(...path(180, 220, 6));
	expect(sum()).toBeCloseTo(401, 1);
	await drag.up();
	await drag.hold(3);
	expect(sum()).toBeCloseTo(401, 1);
	expect(width(page.getByTestId('start').element())).toBe(80);
	expect(width(panel().element())).toBe(220);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '220');
});

test('unmounted mid-drag, the group leaves no layer, page cursor, or selection lock behind', async () => {
	const screen = await render(ResizableHarness);
	const drag = recorder();
	await drag.down();
	await drag.to(180);
	expect(overlay()).not.toBeNull();
	await screen.unmount();
	expect(overlay()).toBeNull();
	expect(getComputedStyle(document.body).cursor).toBe('auto');
	expect(userSelect(document.body)).not.toBe('none');
});

test('in an open sheet the layer goes in the dialog, and covers the dialog and the page around it', async () => {
	const { width: viewportWidth, height: viewportHeight } = {
		width: innerWidth,
		height: innerHeight
	};
	onTestFinished(() => page.viewport(viewportWidth, viewportHeight));
	await page.viewport(390, 844);
	await render(ResizableHarness, { breakpoint: '600px', split: true });
	await page.getByRole('button', { name: 'Details' }).click();
	await expect.element(sheet()).toBeVisible();
	const dialog = sheet().element();
	const separator = page.getByRole('separator', { name: 'Resize events' }).element();
	const events = page.getByTestId('events').element() as HTMLElement;
	const drag = recorder(separator, events);

	await drag.down();
	await drag.to(...path(120, 80, 8));
	const layer = overlay();
	expect(layer).not.toBeNull();
	const inside = box(dialog);
	expect(document.elementFromPoint(inside.left + 20, inside.top + 20)).toBe(layer);
	expect(document.elementFromPoint(inside.left / 2, innerHeight / 2)).toBe(layer);
	expect(layer?.parentElement).toBe(dialog);
	expect(getComputedStyle(layer!).cursor).toBe('row-resize');
	expect(height(events)).toBeCloseTo(80, 0);
	await drag.up();
	expect(overlay()).toBeNull();
	await expect.element(sheet()).toBeVisible();
});

test('crossing the breakpoint keeps the size and the collapsed state, and ends a drag', async () => {
	const { width: viewportWidth, height: viewportHeight } = {
		width: innerWidth,
		height: innerHeight
	};
	onTestFinished(() => page.viewport(viewportWidth, viewportHeight));
	await page.viewport(800, 600);
	const { rerender } = await render(ResizableHarness, {
		breakpoint: '600px',
		collapsible: true,
		size: 200
	});
	const drag = recorder();
	await drag.down();
	await drag.to(210);
	await page.viewport(390, 844);
	await expect.element(handle()).not.toBeInTheDocument();
	await page.viewport(800, 600);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '210');
	expect(width(panel().element())).toBe(210);

	await rerender({ collapsed: true });
	await page.viewport(390, 844);
	await expect.element(handle()).not.toBeInTheDocument();
	await page.viewport(800, 600);
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(width(panel().element())).toBe(0);
});
