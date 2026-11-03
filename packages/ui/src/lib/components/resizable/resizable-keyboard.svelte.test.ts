import axe from 'axe-core';
import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve } from '../style.test.utils.js';
import ResizableHandle from './ResizableHandle.svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import {
	handle,
	inner,
	panel,
	fill,
	group,
	sheet,
	box,
	width,
	height,
	focusHandle,
	mouse,
	press,
	near,
	dragTo
} from './resizable.test.utils.js';

test('the handle is a separator whose value is the size of the panel it controls, and the value follows the size', async () => {
	const { rerender } = await render(ResizableHarness);
	const node = handle();

	await expect.element(group()).toHaveAttribute('data-slot', 'resizable-group');
	await expect.element(group()).toHaveAttribute('data-direction', 'horizontal');
	await expect.element(panel()).toHaveAttribute('data-slot', 'resizable-panel');
	await expect.element(node).toHaveAttribute('data-slot', 'resizable-handle');
	expect(panel().element().firstElementChild?.getAttribute('data-slot')).toBe(
		'resizable-panel-content'
	);
	await expect.element(node).toHaveAttribute('aria-orientation', 'vertical');
	await expect.element(node).toHaveAttribute('aria-controls', panel().element().id);
	await expect.element(node).toHaveAttribute('tabindex', '0');
	await expect.element(node).toHaveAttribute('aria-valuenow', '150');
	await expect.element(node).toHaveAttribute('aria-valuemin', '100');
	await expect.element(node).toHaveAttribute('aria-valuemax', '250');
	await expect.element(node).toHaveAttribute('aria-valuetext', '150 pixels');
	expect(width(panel().element())).toBe(150);
	expect(width(fill().element())).toBe(250);

	await rerender({ size: 200 });
	await expect.element(node).toHaveAttribute('aria-valuenow', '200');
	expect(width(panel().element())).toBe(200);

	// The value stays within the minimum and maximum, whatever the bound size.
	await rerender({ size: 400 });
	await expect.element(node).toHaveAttribute('aria-valuenow', '250');
	expect(width(panel().element())).toBe(250);

	await rerender({ collapsible: true });
	await expect.element(node).toHaveAttribute('aria-valuemin', '0');
	await rerender({ collapsed: true });
	await expect.element(node).toHaveAttribute('aria-valuenow', '0');
	await expect.element(node).toHaveAttribute('aria-valuetext', 'Collapsed');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(width(panel().element())).toBe(0);

	// Without a maximum, a pixel panel can reach the length of the group.
	await rerender({ collapsed: false, maxSize: null });
	await expect.element(node).toHaveAttribute('aria-valuemax', '401');
});

test('in percent, the values are percent of the group, and a vertical group has a horizontal separator', async () => {
	await render(ResizableHarness, {
		direction: 'vertical',
		unit: '%',
		defaultSize: 30,
		minSize: 20,
		maxSize: null
	});
	const node = handle();

	await expect.element(node).toHaveAttribute('aria-orientation', 'horizontal');
	await expect.element(node).toHaveAttribute('aria-valuenow', '30');
	await expect.element(node).toHaveAttribute('aria-valuemin', '20');
	await expect.element(node).toHaveAttribute('aria-valuemax', '100');
	await expect.element(node).toHaveAttribute('aria-valuetext', '30 percent');
	expect(height(panel().element())).toBeCloseTo(301 * 0.3, 1);
});

test('arrow keys along the group move the handle a step, Home collapses or goes to the minimum, End goes to the maximum, and Enter collapses and restores', async () => {
	const onSizeChange = vi.fn();
	const onCollapsedChange = vi.fn();
	await render(ResizableHarness, { collapsible: true, onSizeChange, onCollapsedChange });
	const node = handle();
	(page.getByRole('button', { name: 'Details' }).element() as HTMLElement).focus();
	await userEvent.tab();
	await expect.element(node).toHaveFocus();

	// The panel is on the right of the handle: moving the handle left grows it.
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '166');
	expect(width(panel().element())).toBe(166);
	await userEvent.keyboard('{ArrowRight}{ArrowRight}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '134');
	expect(onSizeChange.mock.calls).toEqual([[166], [150], [134]]);

	// Arrows across the group are left to the page.
	const seen: boolean[] = [];
	const record = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
	addEventListener('keydown', record);
	onTestFinished(() => removeEventListener('keydown', record));
	await userEvent.keyboard('{ArrowUp}{ArrowDown}');
	await tick();
	expect(seen).toEqual([false, false]);
	await expect.element(node).toHaveAttribute('aria-valuenow', '134');

	// Home makes the panel as small as it gets: collapsed.
	await userEvent.keyboard('{Home}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(node).toHaveAttribute('aria-valuenow', '0');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(node).toHaveAttribute('aria-valuenow', '100');
	// The arrows stop at the minimum.
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(node).toHaveAttribute('aria-valuenow', '100');
	await userEvent.keyboard('{End}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '250');

	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(node).toHaveAttribute('aria-valuenow', '0');
	expect(width(panel().element())).toBe(0);
	const content = panel().element().firstElementChild as HTMLElement;
	expect(content.inert).toBe(true);
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(node).toHaveAttribute('aria-valuenow', '250');
	expect(content.inert).toBe(false);
	expect(onCollapsedChange.mock.calls).toEqual([[true], [false], [true], [false]]);

	// A collapsed panel opens at its minimum toward its own side.
	await userEvent.keyboard('{Enter}{ArrowRight}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(node).toHaveAttribute('aria-valuenow', '100');
});

test('in a vertical group Up and Down move the handle, and a panel before the handle grows toward the end', async () => {
	await render(ResizableHarness, { direction: 'vertical', order: 'start' });
	const node = handle();
	focusHandle();

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '166');
	expect(height(panel().element())).toBe(166);
	await userEvent.keyboard('{ArrowUp}{ArrowUp}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '134');
	await userEvent.keyboard('{ArrowLeft}{ArrowRight}');
	await tick();
	await expect.element(node).toHaveAttribute('aria-valuenow', '134');
	// A panel that does not collapse goes to its minimum on Home.
	await userEvent.keyboard('{Home}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '100');
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '132');

	await press(node.element());
	await mouse(group().element(), 200, 132.25 + 40);
	await near(() => height(panel().element()), 172);
	await commands.mouse({ button: 'up' });
});

test('right to left, the panel after the handle is on its left, so the arrows and the drag follow the layout', async () => {
	const { rerender } = await render(ResizableHarness, { dir: 'rtl' });
	const node = handle();
	const panelNode = panel().element();
	expect(box(panelNode).left).toBe(box(group().element()).left);
	expect(box(fill().element()).right).toBe(box(group().element()).right);
	focusHandle();

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '134');
	await userEvent.keyboard('{ArrowRight}{ArrowRight}');
	await expect.element(node).toHaveAttribute('aria-valuenow', '166');

	await rerender({ size: 150 });
	await press(node.element());
	await dragTo(150.25 + 30);
	await near(() => width(panelNode), 180);
	await commands.mouse({ button: 'up' });
});

test('right to left in a nested group, the arrows follow the layout, and keys at a limit change nothing and report nothing', async () => {
	const onSizeChange = vi.fn();
	await render(ResizableHarness, { dir: 'rtl', direction: 'vertical', nested: true, onSizeChange });
	const terminal = page.getByTestId('terminal').element();
	expect(box(terminal).left).toBe(box(page.getByTestId('inner').element()).left);

	(inner().element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '38');
	await userEvent.keyboard('{ArrowRight}{ArrowRight}');
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '42');
	await userEvent.keyboard('{End}{ArrowRight}');
	await expect.element(inner()).toHaveAttribute('aria-valuenow', '80');

	focusHandle();
	await userEvent.keyboard('{End}');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '250');
	await userEvent.keyboard('{ArrowUp}{End}');
	await tick();
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '250');
	expect(onSizeChange.mock.calls).toEqual([[250]]);
});

test('a press with the mouse focuses the handle without a focus ring, and the keyboard brings it back', async () => {
	await render(ResizableHarness);
	const node = handle().element() as HTMLElement;

	await press(node);
	await commands.mouse({ button: 'up' });
	await mouse(page.getByTestId('log').element(), 4, 4);
	await expect.element(handle()).toHaveFocus();
	expect(node.matches(':focus-visible')).toBe(false);
	await expect.poll(() => getComputedStyle(node, '::after').opacity).toBe('0');

	(page.getByRole('button', { name: 'Details' }).element() as HTMLElement).focus();
	await userEvent.tab();
	await expect.element(handle()).toHaveFocus();
	expect(node.matches(':focus-visible')).toBe(true);
	expect(node.hasAttribute('data-pointer')).toBe(false);
	await expect.poll(() => getComputedStyle(node, '::after').opacity).toBe('1');
});

test('with the blue accent the keyboard focus bar is the primary text color in carbon and the accent in paper', async () => {
	const html = document.documentElement;
	html.dataset.accent = 'blue';
	onTestFinished(() => html.removeAttribute('data-accent'));
	for (const [theme, color] of [
		['carbon', 'content-primary'],
		['paper', 'accent']
	]) {
		const { unmount } = await render(ResizableHarness, { theme });
		const node = handle().element() as HTMLElement;

		(page.getByRole('button', { name: 'Details' }).element() as HTMLElement).focus();
		await userEvent.tab();
		await expect.element(handle()).toHaveFocus();
		await expect.poll(() => getComputedStyle(node, '::after').opacity).toBe('1');
		expect(getComputedStyle(node, '::after').backgroundColor, theme).toBe(
			resolve(`var(--palta-color-${color})`, node)
		);
		await unmount();
	}
});

test('with collapsedSize, the smallest value of the handle is that size, and the handle says Collapsed there', async () => {
	const { rerender } = await render(ResizableHarness, { collapsible: true, collapsedSize: 30 });
	await expect.element(handle()).toHaveAttribute('aria-valuemin', '30');
	await rerender({ collapsed: true });
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '30');
	await expect.element(handle()).toHaveAttribute('aria-valuetext', 'Collapsed');
	await rerender({ collapsed: false, collapsible: false });
	await expect.element(handle()).toHaveAttribute('aria-valuemin', '100');
});

test('a part outside Resizable.Group says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(ResizableHandle)).rejects.toThrow(
		'Resizable.Handle must be inside Resizable.Group'
	);
});

test('open, collapsed, nested, and as a sheet, in carbon and graphite, there are no axe violations', async () => {
	const { width: viewportWidth, height: viewportHeight } = {
		width: innerWidth,
		height: innerHeight
	};
	onTestFinished(() => page.viewport(viewportWidth, viewportHeight));
	for (const theme of ['carbon', 'graphite']) {
		const open = await render(ResizableHarness, { theme, collapsible: true });
		await expect.element(handle()).toBeVisible();
		expect((await axe.run(open.container)).violations).toEqual([]);
		await open.rerender({ collapsed: true });
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
		expect((await axe.run(open.container)).violations).toEqual([]);
		await open.unmount();

		const nested = await render(ResizableHarness, { theme, nested: true });
		await expect.element(inner()).toBeVisible();
		expect((await axe.run(nested.container)).violations).toEqual([]);
		await nested.unmount();

		await page.viewport(390, 844);
		const narrow = await render(ResizableHarness, { theme, breakpoint: '600px' });
		await page.getByRole('button', { name: 'Details' }).click();
		await expect.element(sheet()).toBeVisible();
		expect((await axe.run(narrow.container)).violations).toEqual([]);
		await narrow.unmount();
		await page.viewport(viewportWidth, viewportHeight);
	}
});
