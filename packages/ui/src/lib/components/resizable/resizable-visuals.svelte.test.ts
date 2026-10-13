import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	group,
	state,
	box,
	mouse,
	press,
	line,
	dragTo,
	alpha,
	opacity,
	gripOf,
	beside
} from './resizable.test.utils.js';

test('collapsed at the outer edge of the group, the line gives way to the edge and the hit area lies inside', async () => {
	const end = await render(ResizableHarness, { collapsible: true, collapsed: true });
	const node = handle().element();
	await expect.element(handle()).toHaveAttribute('data-edge', 'end');
	expect(line(node)).toBe('rgba(0, 0, 0, 0)');
	expect(getComputedStyle(node, '::before').left).toBe('-10px');
	expect(getComputedStyle(node, '::before').right).toBe('0px');
	expect(box(node).right).toBe(box(group().element()).right);

	await end.rerender({ collapsed: false });
	await expect.element(handle()).not.toHaveAttribute('data-edge');
	expect(line(node)).not.toBe('rgba(0, 0, 0, 0)');
	await end.unmount();

	await render(ResizableHarness, { collapsible: true, collapsed: true, order: 'start' });
	await expect.element(handle()).toHaveAttribute('data-edge', 'start');
	expect(getComputedStyle(handle().element(), '::before').left).toBe('0px');
	expect(getComputedStyle(handle().element(), '::before').right).toBe('-10px');
});

test('collapsed at the bottom of a vertical group, the line gives way too', async () => {
	await render(ResizableHarness, { collapsible: true, collapsed: true, direction: 'vertical' });
	const node = handle().element();
	await expect.element(handle()).toHaveAttribute('data-edge', 'end');
	expect(line(node)).toBe('rgba(0, 0, 0, 0)');
	expect(getComputedStyle(node, '::before').top).toBe('-10px');
	expect(getComputedStyle(node, '::before').bottom).toBe('0px');
});

test('collapsed, the handle shows a pill centered on the line and inside the group, and loses it once expanded', async () => {
	const end = await render(ResizableHarness, { collapsible: true, collapsed: true });
	const node = handle().element();
	const pill = () => getComputedStyle(node, '::after');
	await expect.element(handle()).toHaveAttribute('data-collapsed', '');
	await expect.element(handle()).toHaveAttribute('aria-valuetext', 'Collapsed');
	expect(pill().opacity).toBe('1');
	expect(pill().backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
	expect(pill().width).toBe('4px');
	expect(pill().height).toBe('28px');
	expect(pill().top).toBe(pill().bottom);
	// It ends 2px inside the edge of the group, so the group's edge and radius never clip it.
	expect(pill().right).toBe('2px');
	expect(box(node).right).toBe(box(group().element()).right);

	await end.rerender({ collapsed: false });
	await expect.element(handle()).not.toHaveAttribute('data-collapsed');
	expect(pill().opacity).toBe('0');
	await end.unmount();

	const start = await render(ResizableHarness, {
		collapsible: true,
		collapsed: true,
		order: 'start'
	});
	expect(getComputedStyle(handle().element(), '::after').left).toBe('2px');
	await start.unmount();

	await render(ResizableHarness, { collapsible: true, collapsed: true, dir: 'rtl' });
	const rtl = getComputedStyle(handle().element(), '::after');
	expect(rtl.left).toBe('2px');
	expect(box(handle().element()).left).toBe(box(group().element()).left);
});

test('collapsed in a vertical group, the pill lies across the line', async () => {
	await render(ResizableHarness, { collapsible: true, collapsed: true, direction: 'vertical' });
	const pill = getComputedStyle(handle().element(), '::after');
	expect(pill.width).toBe('28px');
	expect(pill.height).toBe('4px');
	expect(pill.left).toBe(pill.right);
	expect(pill.bottom).toBe('2px');
});

test('with grip, the handle shows a grip of dots centered on the line, across it in a vertical group, and gives way to the pill', async () => {
	const plain = await render(ResizableHarness);
	expect(handle().element().querySelector('[data-slot="resizable-grip"]')).toBeNull();
	await plain.unmount();

	const horizontal = await render(ResizableHarness, { grip: 'always', collapsible: true });
	const node = handle().element();
	const dots = node.querySelector('[data-slot="resizable-grip"]');
	if (!dots) throw new Error('the handle has no grip');
	const center = (rect: DOMRect) => [rect.left + rect.width / 2, rect.top + rect.height / 2];
	expect(box(dots).width).toBe(11);
	expect(box(dots).height).toBe(16);
	const [x, y] = center(box(dots));
	const [lineX, lineY] = center(box(node));
	expect(x).toBeCloseTo(lineX, 1);
	expect(y).toBeCloseTo(lineY, 1);
	expect(getComputedStyle(dots).pointerEvents).toBe('none');
	expect(getComputedStyle(dots).opacity).toBe('1');
	await horizontal.rerender({ collapsed: true });
	await expect.poll(() => getComputedStyle(dots).opacity).toBe('0');
	await horizontal.unmount();

	await render(ResizableHarness, { grip: 'always', direction: 'vertical' });
	const across = handle().element().querySelector('[data-slot="resizable-grip"]');
	if (!across) throw new Error('the handle has no grip');
	expect(box(across).width).toBe(16);
	expect(box(across).height).toBe(11);
	const [ax, ay] = center(box(across));
	const [bx, by] = center(box(handle().element()));
	expect(ax).toBeCloseTo(bx, 1);
	expect(ay).toBeCloseTo(by, 1);
});

test('with grip off, the handle has no grip', async () => {
	const plain = await render(ResizableHarness);
	expect(handle().element().querySelector('[data-slot="resizable-grip"]')).toBeNull();
	await plain.unmount();

	await render(ResizableHarness, { grip: 'off' });
	expect(handle().element().querySelector('[data-slot="resizable-grip"]')).toBeNull();
	expect(handle().element().hasAttribute('data-grip')).toBe(false);
});

test('with grip always, the grip shows wherever the mouse is', async () => {
	await render(ResizableHarness, { grip: 'always' });
	await expect.element(handle()).toHaveAttribute('data-grip', 'always');
	await beside(-200);
	expect(opacity(gripOf())).toBe('1');
	await beside(10);
	expect(opacity(gripOf())).toBe('1');
	expect(handle().element().hasAttribute('data-near')).toBe(false);
});

test('with grip near, the grip shows only while the mouse is within 24px of the line, and fades unless motion is reduced', async () => {
	const { rerender } = await render(ResizableHarness, { grip: 'near' });
	await expect.element(handle()).toHaveAttribute('data-grip', 'near');
	await beside(-100);
	await expect.poll(() => opacity(gripOf())).toBe('0');
	expect(getComputedStyle(gripOf()).transitionDuration).toBe('0s');

	for (const offset of [-20, 21, 0]) {
		await beside(offset);
		await expect.element(handle()).toHaveAttribute('data-near', '');
		await expect.poll(() => opacity(gripOf())).toBe('1');
	}
	await beside(-30);
	await expect.element(handle()).not.toHaveAttribute('data-near');
	await expect.poll(() => opacity(gripOf())).toBe('0');

	await rerender({ duration: 220 });
	expect(getComputedStyle(gripOf()).transitionDuration).toBe('0.12s');
});

test('with grip near, the grip hides again once the mouse leaves the zone or the group', async () => {
	await render(ResizableHarness, { grip: 'near' });
	await beside(-100);
	await expect.poll(() => opacity(gripOf())).toBe('0');

	await beside(-10);
	await expect.poll(() => opacity(gripOf())).toBe('1');
	await beside(60);
	await expect.poll(() => opacity(gripOf())).toBe('0');

	await beside(10);
	await expect.poll(() => opacity(gripOf())).toBe('1');
	await mouse(state().element(), 4, 4);
	await expect.element(handle()).not.toHaveAttribute('data-near');
	await expect.poll(() => opacity(gripOf())).toBe('0');
});

test('with grip near, keyboard focus and a drag show the grip wherever the mouse is', async () => {
	await render(ResizableHarness, { grip: 'near' });
	const node = handle().element() as HTMLElement;
	await beside(-200);
	await expect.poll(() => opacity(gripOf())).toBe('0');

	(page.getByRole('button', { name: 'Details' }).element() as HTMLElement).focus();
	await userEvent.tab();
	await expect.element(handle()).toHaveFocus();
	await expect.poll(() => opacity(gripOf())).toBe('1');
	node.blur();
	await expect.poll(() => opacity(gripOf())).toBe('0');

	// Past the panel's maximum the line stops while the pointer goes on, far from the line.
	await press(node);
	await dragTo(20);
	await expect.element(handle()).toHaveAttribute('data-dragging', '');
	expect(box(node).left - box(group().element()).left).toBeGreaterThan(120);
	await expect.element(handle()).not.toHaveAttribute('data-near');
	await expect.poll(() => opacity(gripOf())).toBe('1');
	await commands.mouse({ button: 'up' });
	await expect.element(handle()).not.toHaveAttribute('data-dragging');
	await expect.poll(() => opacity(gripOf())).toBe('0');
});

test('with grip near, a click and a text selection 20px from the line reach the content of the panels', async () => {
	await render(ResizableHarness, { grip: 'near' });
	const node = handle().element();
	const details = page.getByTestId('details').element();
	const log = page.getByTestId('log').element();
	await beside(-100);
	await expect.poll(() => opacity(gripOf())).toBe('0');

	const line = box(node).left;
	const middle = (element: Element) => box(element).top + box(element).height / 2;
	expect(document.elementFromPoint(line - 20, middle(log))).toBe(log);
	expect(document.elementFromPoint(line + 21, middle(details))).toBe(details);

	const clicks: EventTarget[] = [];
	const record = (event: Event) => {
		if (event.target) clicks.push(event.target);
	};
	log.addEventListener('click', record);
	details.addEventListener('click', record);
	onTestFinished(() => {
		log.removeEventListener('click', record);
		details.removeEventListener('click', record);
	});

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await mouse(details, 20, box(details).height / 2, 'down');
	await expect.poll(() => opacity(gripOf())).toBe('1');
	await commands.mouse({ button: 'up' });
	await mouse(log, box(log).width - 20, box(log).height / 2, 'down');
	await commands.mouse({ button: 'up' });
	expect(clicks).toEqual([details, log]);
	expect(node.hasAttribute('data-dragging')).toBe(false);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');

	// Along the first line of the text.
	await mouse(details, 20, 10, 'down');
	await mouse(details, 120, 10);
	await commands.mouse({ button: 'up' });
	const selection = getSelection();
	expect(selection?.toString().length).toBeGreaterThan(5);
	expect(details.contains(selection?.anchorNode ?? null)).toBe(true);
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
});

test('on a touch screen, grip near shows the grip as always', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	await render(ResizableHarness, { grip: 'near' });
	await beside(-200);
	await expect.poll(() => opacity(gripOf())).toBe('0');

	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	await expect.poll(() => opacity(gripOf())).toBe('1');
	expect(handle().element().hasAttribute('data-near')).toBe(false);
});

test('collapsed to collapsedSize, the line shows, and the collapsed pill sits on the edge of the strip inside the group', async () => {
	for (const [direction, order] of [
		['vertical', 'end'],
		['horizontal', 'start']
	] as const) {
		const screen = await render(ResizableHarness, {
			direction,
			order,
			collapsible: true,
			collapsed: true,
			collapsedSize: 32
		});
		const node = handle().element();
		const vertical = direction === 'vertical';
		await expect.element(handle()).toHaveAttribute('data-collapsed', '');
		await expect.element(handle()).not.toHaveAttribute('data-edge');
		expect(alpha(line(node))).toBeGreaterThan(0);

		const outer = box(group().element());
		const h = box(node);
		expect(vertical ? outer.bottom - h.bottom : h.left - outer.left).toBe(32);
		const after = getComputedStyle(node, '::after');
		expect(after.opacity).toBe('1');
		const pill = {
			left: h.left + parseFloat(after.left),
			right: h.right - parseFloat(after.right),
			top: h.top + parseFloat(after.top),
			bottom: h.bottom - parseFloat(after.bottom)
		};
		expect(pill.left).toBeGreaterThanOrEqual(outer.left);
		expect(pill.right).toBeLessThanOrEqual(outer.right);
		expect(pill.top).toBeGreaterThanOrEqual(outer.top);
		expect(pill.bottom).toBeLessThanOrEqual(outer.bottom);
		const across = vertical
			? [pill.top + pill.bottom, h.top + h.bottom]
			: [pill.left + pill.right, h.left + h.right];
		expect(Math.abs(across[0] - across[1]) / 2).toBeLessThanOrEqual(1);
		await screen.unmount();
	}
});
