import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	inner,
	panel,
	fill,
	group,
	box,
	width,
	height,
	recorder,
	path,
	rendersState
} from './resizable.test.utils.js';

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
		await expect.element(inner()).toHaveAttribute('aria-valuenow', '80');
		await expect.element(page.getByTestId('terminal')).toHaveAttribute('data-state', 'expanded');
		for (const size of await outerDrag()) expect(size).toBeCloseTo(across(innerGroup) * 0.8, 0);

		(inner().element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByTestId('terminal')).toHaveAttribute('data-state', 'collapsed');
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
		await expect.poll(() => panelNode.dataset.state).toBe('collapsed');
		expect(along()).toBe(0);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => Math.abs(along() - from)).toBeLessThanOrEqual(0.5);
	});
}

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
