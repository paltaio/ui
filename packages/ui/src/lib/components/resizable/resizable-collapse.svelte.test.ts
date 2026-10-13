import { tick } from 'svelte';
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
	renderStates,
	goesThrough
} from './resizable.test.utils.js';

const value = (separator: Element) => Number(separator.getAttribute('aria-valuenow'));

/** The bound size the harness shows. */
const bound = () => Number(state().element().textContent?.trim().split(/\s+/)[0]);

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
