import axe from 'axe-core';
import type { ComponentProps } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { at, frames, hoverStart, press, start, wait } from '../shared.test.utils.js';
import { computed, contrast, luminance, rect, settle, unregister } from '../style.test.utils.js';
import ScrollAreaAnchorHarness from './ScrollAreaAnchorHarness.test.svelte';
import ScrollAreaFieldHarness from './ScrollAreaFieldHarness.test.svelte';
import ScrollAreaFocusHarness from './ScrollAreaFocusHarness.test.svelte';
import ScrollAreaHarness from './ScrollAreaHarness.test.svelte';
import ScrollAreaInGroupHarness from './ScrollAreaInGroupHarness.test.svelte';
import ScrollAreaNested from './ScrollAreaNested.test.svelte';
import { inset, parts, scrollTimelines, snapped, trackPointer } from './scroll-area.test.utils.js';

/** Dispatches a vertical wheel event in the given unit on `node`, and returns it. */
function wheel(node: HTMLElement, deltaY: number, deltaMode: number = WheelEvent.DOM_DELTA_PIXEL) {
	const event = new WheelEvent('wheel', { deltaY, deltaMode, bubbles: true, cancelable: true });
	node.dispatchEvent(event);
	return event;
}

const edges = (area: HTMLElement) =>
	['x-start', 'x-end', 'y-start', 'y-end'].filter((edge) =>
		area.hasAttribute(`data-overflow-${edge}`)
	);

// Parks the mouse away from the area, so the next harness does not render under it.
afterEach(hoverStart);

test('an overflowing viewport is focusable, and a named region when labelled', async () => {
	const { rerender } = await render(ScrollAreaHarness);
	const { viewport } = parts();

	await expect.poll(() => viewport.tabIndex).toBe(0);
	expect(viewport.hasAttribute('role')).toBe(false);

	await rerender({ label: 'Snapshots' });
	await expect
		.element(page.getByRole('region', { name: 'Snapshots' }))
		.toHaveAttribute('data-slot', 'scroll-area-viewport');
});

test('focusable={false} keeps an overflowing viewport out of the tab order', async () => {
	await render(ScrollAreaHarness, { focusable: false });
	const { area, viewport } = parts();

	await expect.poll(() => edges(area)).toEqual(['y-end']);
	expect(viewport.tabIndex).toBe(-1);
});

test('a viewport is in the tab order only while its content overflows', async () => {
	const { rerender } = await render(ScrollAreaHarness, { rows: 2 });
	const { viewport } = parts();
	const start = page.getByRole('textbox', { name: 'Start' });

	await start.click();
	await userEvent.tab();
	await expect.element(page.getByRole('textbox', { name: 'End' })).toHaveFocus();
	expect(viewport.tabIndex).toBe(-1);

	await rerender({ rows: 40 });
	await expect.poll(() => viewport.tabIndex).toBe(0);
	await start.click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();

	await rerender({ rows: 2 });
	await expect.poll(() => viewport.tabIndex).toBe(-1);
});

test('native scrollbars are hidden and take no space', async () => {
	await render(ScrollAreaHarness, { orientation: 'both', wide: true });
	const { viewport } = parts();

	expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	expect(viewport.offsetWidth).toBe(viewport.clientWidth);
	expect(viewport.offsetHeight).toBe(viewport.clientHeight);
});

test('absolutely positioned content does not extend past the area', async () => {
	await render(ScrollAreaHarness);
	const { area, viewport } = parts();
	const hidden = document.createElement('span');
	hidden.textContent = 'Copied';
	hidden.style.position = 'absolute';
	page.getByTestId('row-40').element().append(hidden);

	expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
	expect(area.scrollHeight).toBe(area.clientHeight);
});

test('the keyboard scrolls the focused viewport, which shows a focus ring', async () => {
	await render(ScrollAreaHarness);
	const { viewport } = parts();

	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();
	expect(getComputedStyle(viewport).outlineStyle).toBe('solid');

	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
});

test('the thumb length is the visible share of the content, and follows content changes', async () => {
	const { rerender } = await render(ScrollAreaHarness, { type: 'auto' });
	const { viewport, bar, thumb } = parts();
	const expected = () =>
		((bar.clientHeight - 2 * inset(bar)) * viewport.clientHeight) / viewport.scrollHeight;

	await expect.poll(() => thumb.getBoundingClientRect().height).toBeCloseTo(expected(), 1);
	const before = thumb.getBoundingClientRect().height;

	await rerender({ type: 'auto', rows: 50 });
	await expect.poll(() => thumb.getBoundingClientRect().height).toBeLessThan(before);
	expect(thumb.getBoundingClientRect().height).toBeCloseTo(expected(), 1);

	await rerender({ type: 'auto', rows: 400 });
	await expect
		.poll(() => thumb.getBoundingClientRect().height)
		.toBe(parseFloat(getComputedStyle(thumb).minHeight));
});

test('the thumb follows the scroll position', async () => {
	await render(ScrollAreaHarness, { type: 'auto' });
	const { viewport, bar, thumb } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const track = () => {
		const box = bar.getBoundingClientRect();
		return { top: box.top + inset(bar), bottom: box.bottom - inset(bar) };
	};

	expect(thumb.getBoundingClientRect().top).toBeCloseTo(track().top, 1);

	viewport.scrollTop = viewport.scrollHeight;
	await expect.poll(() => thumb.getBoundingClientRect().bottom).toBeCloseTo(track().bottom, 1);

	viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
	const middle = (track().top + track().bottom) / 2;
	await expect
		.poll(() => {
			const box = thumb.getBoundingClientRect();
			return (box.top + box.bottom) / 2;
		})
		.toBeCloseTo(middle, 0);
});

test('type auto shows the scrollbar whenever the content overflows', async () => {
	const { rerender } = await render(ScrollAreaHarness, { type: 'auto' });
	const { bar } = parts();

	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	await rerender({ type: 'auto', rows: 2 });
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('in paper the thumb is at least 3.4:1 against the surface under it', async () => {
	await render(ScrollAreaHarness, { type: 'auto', theme: 'paper' });
	const { area, bar, thumb } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await settle(area);

	expect(contrast(luminance(thumb), luminance(bar))).toBeGreaterThanOrEqual(3.4);
});

test('content that fits shows no scrollbar, even on hover', async () => {
	await render(ScrollAreaHarness, { rows: 2 });
	const { bar } = parts();

	await page.getByTestId('area').hover();
	await wait(100);
	expect(bar.dataset.state).toBe('hidden');
});

test('dragging the thumb scrolls the viewport', async () => {
	await render(ScrollAreaHarness, { type: 'auto' });
	const { viewport, bar, thumb } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const max = viewport.scrollHeight - viewport.clientHeight;

	await userEvent.dragAndDrop(thumb, bar, {
		targetPosition: { x: bar.clientWidth / 2, y: bar.clientHeight - 1 }
	});
	await expect.poll(() => viewport.scrollTop).toBe(max);
	expect(document.body.style.webkitUserSelect).toBe('');
	expect(document.getSelection()?.toString()).toBe('');
});

test('pressing the track centers the thumb under the pointer', async () => {
	await render(ScrollAreaHarness, { type: 'auto' });
	const { viewport, bar, thumb } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const max = viewport.scrollHeight - viewport.clientHeight;
	const length = thumb.getBoundingClientRect().height;
	const range = bar.clientHeight - 2 * inset(bar) - length;
	const pointer = trackPointer(bar, 'clientY');

	await userEvent.click(bar, { position: { x: bar.clientWidth / 2, y: bar.clientHeight / 2 } });
	const travelled = pointer() - bar.getBoundingClientRect().top - inset(bar) - length / 2;
	await expect
		.poll(() => Math.abs(viewport.scrollTop - (travelled / range) * max))
		.toBeLessThanOrEqual(1);
	const box = thumb.getBoundingClientRect();
	expect((box.top + box.bottom) / 2).toBeCloseTo(pointer(), 0);
});

test('the wheel over a scrollbar scrolls the viewport', async () => {
	await render(ScrollAreaHarness, { type: 'auto' });
	const { viewport, bar } = parts();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	await userEvent.wheel(bar, { delta: { y: 120 } });
	await expect.poll(() => viewport.scrollTop).toBeCloseTo(120, 0);
});

test('the wheel over the scrollbar of a snapping viewport moves to a snap position', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', type: 'auto', snap: true });
	const { viewport, bar } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	await userEvent.wheel(bar, { delta: { x: 40 } });
	await expect.poll(() => viewport.scrollLeft).toBeGreaterThan(0);
	await expect.poll(() => snapped(viewport)).toBe(true);
});

test('a vertical wheel over the horizontal scrollbar scrolls sideways, and over the content as usual', async () => {
	await render(ScrollAreaHarness, { orientation: 'both', type: 'auto', wide: true });
	const { viewport, bar } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	await userEvent.wheel(bar, { delta: { y: 120 } });
	await expect.poll(() => viewport.scrollLeft).toBeCloseTo(120, 0);
	expect(viewport.scrollTop).toBe(0);

	await userEvent.wheel(viewport, { delta: { y: 120 } });
	await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
	expect(viewport.scrollLeft).toBeCloseTo(120, 0);
});

test('a vertical wheel over the horizontal scrollbar counts lines and pages', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', type: 'auto', wide: true, rows: 2 });
	const { viewport, bar } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const line = parseFloat(getComputedStyle(viewport).lineHeight);

	expect(wheel(bar, 2, WheelEvent.DOM_DELTA_LINE).defaultPrevented).toBe(true);
	// Firefox rounds a scroll offset to its own pixel grid, up to a pixel away.
	expect(Math.abs(viewport.scrollLeft - 2 * line)).toBeLessThanOrEqual(1);
	viewport.scrollLeft = 0;
	wheel(bar, 1, WheelEvent.DOM_DELTA_PAGE);
	expect(Math.abs(viewport.scrollLeft - viewport.clientWidth)).toBeLessThanOrEqual(1);
});

test('at the limit, a vertical wheel over the horizontal scrollbar is left to the page', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', type: 'auto', wide: true, rows: 2 });
	const { viewport, bar } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const max = viewport.scrollWidth - viewport.clientWidth;

	expect(wheel(bar, -100).defaultPrevented).toBe(false);
	expect(viewport.scrollLeft).toBe(0);
	viewport.scrollLeft = max;
	expect(wheel(bar, 100).defaultPrevented).toBe(false);
	expect(viewport.scrollLeft).toBe(max);
	expect(wheel(bar, -100).defaultPrevented).toBe(true);
	expect(Math.abs(viewport.scrollLeft - (max - 100))).toBeLessThanOrEqual(1);
});

test('right to left, a vertical wheel over the horizontal scrollbar turned down scrolls left', async () => {
	await render(ScrollAreaHarness, {
		orientation: 'horizontal',
		type: 'auto',
		wide: true,
		rows: 2,
		dir: 'rtl'
	});
	const { viewport, bar } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	expect(wheel(bar, -100).defaultPrevented).toBe(false);
	expect(viewport.scrollLeft).toBe(0);
	await userEvent.wheel(bar, { delta: { y: 120 } });
	await expect.poll(() => viewport.scrollLeft).toBeCloseTo(-120, 0);
});

test('right to left, the horizontal thumb starts at the right and follows scrollLeft', async () => {
	await render(ScrollAreaHarness, {
		orientation: 'horizontal',
		type: 'auto',
		wide: true,
		rows: 2,
		dir: 'rtl'
	});
	const { viewport, bar, thumb } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const pad = parseFloat(getComputedStyle(bar).paddingLeft);
	const max = viewport.scrollWidth - viewport.clientWidth;

	expect(viewport.scrollLeft).toBe(0);
	expect(thumb.getBoundingClientRect().right).toBeCloseTo(
		bar.getBoundingClientRect().right - pad,
		1
	);

	viewport.scrollLeft = -max;
	await expect
		.poll(() => thumb.getBoundingClientRect().left)
		.toBeCloseTo(bar.getBoundingClientRect().left + pad, 1);

	await userEvent.click(bar, { position: { x: bar.clientWidth - 1, y: bar.clientHeight / 2 } });
	await expect.poll(() => viewport.scrollLeft).toBe(0);
});

test('viewportClass goes to the viewport, not the root', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', snap: true });
	const { area, viewport } = parts('horizontal');

	expect(viewport.classList.contains('snap')).toBe(true);
	expect(area.classList.contains('snap')).toBe(false);
});

test('the root marks each edge that has more content beyond it', async () => {
	const { rerender } = await render(ScrollAreaHarness);
	const { area, viewport } = parts();

	await expect.poll(() => edges(area)).toEqual(['y-end']);
	viewport.scrollTop = 100;
	await expect.poll(() => edges(area)).toEqual(['y-start', 'y-end']);
	viewport.scrollTop = viewport.scrollHeight;
	await expect.poll(() => edges(area)).toEqual(['y-start']);

	await rerender({ rows: 2 });
	await expect.poll(() => edges(area)).toEqual([]);
});

test('right to left, the inline start edge is on the right', async () => {
	await render(ScrollAreaHarness, {
		orientation: 'horizontal',
		wide: true,
		rows: 2,
		dir: 'rtl',
		fade: true
	});
	const { area, viewport } = parts('horizontal');

	await expect.poll(() => edges(area)).toEqual(['x-end']);
	expect(getComputedStyle(viewport).maskImage).toContain('to left');
	viewport.scrollLeft = -(viewport.scrollWidth - viewport.clientWidth);
	await expect.poll(() => edges(area)).toEqual(['x-start']);
});

/** The fade at each edge of a viewport: inline start and end, then block start and end. */
const fadesOf = (viewport: HTMLElement) => {
	const style = getComputedStyle(viewport);
	return ['x-start', 'x-end', 'y-start', 'y-end'].map((edge) =>
		style.getPropertyValue(`--palta-scroll-area-fade-${edge}`).trim()
	);
};

test('fade masks only the edges that have more content beyond them', async () => {
	const { rerender } = await render(ScrollAreaHarness, { fade: true });
	const { area, viewport } = parts();
	const size = getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade');
	const fades = () => fadesOf(viewport);

	expect(size).toMatch(/^[1-9]\d*px$/);
	expect(getComputedStyle(viewport).maskImage).not.toBe('none');
	await expect.poll(fades).toEqual(['0px', '0px', '0px', size]);
	viewport.scrollTop = 100;
	await expect.poll(fades).toEqual(['0px', '0px', size, size]);
	viewport.scrollTop = viewport.scrollHeight;
	await expect.poll(fades).toEqual(['0px', '0px', size, '0px']);

	await rerender({ fade: true, rows: 2 });
	await expect.poll(fades).toEqual(['0px', '0px', '0px', '0px']);
	await rerender({ fade: false, rows: 40 });
	expect(getComputedStyle(viewport).maskImage).toBe('none');
});

test('without registered fade properties the edges with more content beyond them fade', async () => {
	unregister('--palta-scroll-area-fade');
	await render(ScrollAreaHarness, { fade: true });
	const { area, viewport } = parts();
	const size = getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade').trim();

	await expect.poll(() => fadesOf(viewport)).toEqual(['0px', '0px', '0px', size]);
	expect(getComputedStyle(viewport).maskImage).not.toBe('none');
	viewport.scrollTop = 100;
	await expect.poll(() => fadesOf(viewport)).toEqual(['0px', '0px', size, size]);
	expect(getComputedStyle(viewport).maskImage).not.toBe('none');
});

test('without registered fade properties a faded area in another one takes none of its fades', async () => {
	unregister('--palta-scroll-area-fade');
	await render(ScrollAreaNested);
	const area = page.getByTestId('area').element();
	const viewportOf = (name: string) => {
		const node = page
			.getByTestId(name)
			.element()
			.querySelector<HTMLElement>(':scope > [data-slot="scroll-area-viewport"]');
		if (!node) throw new Error(`${name} renders no viewport`);
		return node;
	};
	const outer = viewportOf('area');
	const size = getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade').trim();

	outer.scrollTop = 200;
	await expect.element(area).toHaveAttribute('data-overflow-y-start');
	await expect.element(area).toHaveAttribute('data-overflow-y-end');
	expect(fadesOf(viewportOf('inner'))).toEqual(['0px', '0px', '0px', '0px']);
	expect(fadesOf(outer)).toEqual(['0px', '0px', size, size]);
});

/** The fades at the given edges of a viewport, in whole pixels. */
const depths = (viewport: HTMLElement, ...edges: string[]) => {
	const style = getComputedStyle(viewport);
	return edges.map((edge) =>
		Math.round(parseFloat(style.getPropertyValue(`--palta-scroll-area-fade-${edge}`)))
	);
};

test.runIf(scrollTimelines)(
	'a vertical fade is as deep as the content beyond its edge, up to the fade length',
	async () => {
		const { rerender } = await render(ScrollAreaHarness, { fade: true, overflowY: 8 });
		const { area, viewport } = parts();
		const size = parseFloat(getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade'));
		const fades = () => depths(viewport, 'y-start', 'y-end');
		expect(viewport.scrollHeight - viewport.clientHeight).toBe(8);

		await expect.poll(fades, { message: 'at the top' }).toEqual([0, 8]);
		viewport.scrollTop = 4;
		await expect.poll(fades, { message: 'scrolled 4px' }).toEqual([4, 4]);
		viewport.scrollTop = 8;
		await expect.poll(fades, { message: 'at the end' }).toEqual([8, 0]);

		await rerender({ fade: true, overflowY: 30 });
		viewport.scrollTop = 0;
		expect(viewport.scrollHeight - viewport.clientHeight).toBe(30);
		await expect.poll(fades, { message: '30px beyond, at the top' }).toEqual([0, size]);
	}
);

test.runIf(scrollTimelines)(
	'an inline fade right to left, and both fades of an area that scrolls both ways, are as deep as the content beyond',
	async () => {
		const horizontal = await render(ScrollAreaHarness, {
			orientation: 'horizontal',
			dir: 'rtl',
			fade: true,
			overflowX: 8
		});
		const inline = parts('horizontal').viewport;
		const x = () => depths(inline, 'x-start', 'x-end');
		expect(inline.scrollWidth - inline.clientWidth).toBe(8);

		await expect.poll(x, { message: 'at the inline start' }).toEqual([0, 8]);
		inline.scrollLeft = -8;
		await expect.poll(x, { message: 'at the inline end' }).toEqual([8, 0]);
		await horizontal.unmount();

		await render(ScrollAreaHarness, {
			orientation: 'both',
			fade: true,
			overflowX: 8,
			overflowY: 8
		});
		const { viewport } = parts();
		expect(viewport.scrollWidth - viewport.clientWidth).toBe(8);
		expect(viewport.scrollHeight - viewport.clientHeight).toBe(8);
		await expect
			.poll(() => depths(viewport, 'x-start', 'x-end', 'y-start', 'y-end'))
			.toEqual([0, 8, 0, 8]);
	}
);

test('with fade, the focus ring and the scrollbars stay outside the mask', async () => {
	await render(ScrollAreaHarness, { type: 'auto', fade: true });
	const { area, viewport, bar } = parts();

	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();
	expect(getComputedStyle(viewport).outlineStyle).toBe('none');
	expect(getComputedStyle(area).outlineStyle).toBe('solid');
	expect(getComputedStyle(area).maskImage).toBe('none');
	expect(viewport.contains(bar)).toBe(false);
});

test('wide content scrolls instead of widening a grid or flex parent', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', wide: true, rows: 2, inGrid: true });
	const { area, viewport } = parts('horizontal');

	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	expect(area.getBoundingClientRect().width).toBe(
		page.getByTestId('frame').element().getBoundingClientRect().width
	);
});

test('with both scrollbars, each stops short of the corner', async () => {
	await render(ScrollAreaHarness, { orientation: 'both', type: 'auto', wide: true });
	const { area, bar: vertical } = parts('vertical');
	const { bar: horizontal } = parts('horizontal');
	const box = area.getBoundingClientRect();

	await expect.element(vertical).toHaveAttribute('data-state', 'visible');
	await expect.element(horizontal).toHaveAttribute('data-state', 'visible');
	expect(vertical.getBoundingClientRect().bottom).toBe(horizontal.getBoundingClientRect().top);
	expect(horizontal.getBoundingClientRect().right).toBe(vertical.getBoundingClientRect().left);
	expect(vertical.getBoundingClientRect().right).toBe(box.right);
	expect(horizontal.getBoundingClientRect().bottom).toBe(box.bottom);
});

test('viewportRef holds the viewport', async () => {
	const onViewport = vi.fn();
	await render(ScrollAreaHarness, { onViewport });

	expect(onViewport).toHaveBeenLastCalledWith(parts().viewport);
});

test('content that grows inside the area leaves a page scrolled past its top where it is', async () => {
	const { rerender } = await render(ScrollAreaAnchorHarness);
	const outer = page.getByTestId('page').element() as HTMLElement;
	const area = page.getByTestId('area').element();
	const viewport = area.querySelector('[data-slot="scroll-area-viewport"]')!;
	// The bottom edge of the area 40px below the top of the page's view: the rows the area cuts
	// off below it lie in the page's view.
	outer.scrollTop += area.getBoundingClientRect().bottom - outer.getBoundingClientRect().top - 40;
	await frames(2);
	const before = outer.scrollTop;
	expect(before).toBeGreaterThan(0);
	expect(viewport.scrollTop).toBe(0);

	await rerender({ grow: 100 });
	await frames(2);
	expect(outer.scrollTop).toBe(before);
});

test('a page scrolled into an area that does not scroll vertically holds the rows in view as content above them grows', async () => {
	const { rerender } = await render(ScrollAreaAnchorHarness, {
		orientation: 'both',
		bounded: false
	});
	const outer = page.getByTestId('page').element() as HTMLElement;
	const area = page.getByTestId('area').element();
	// The top of the area 200px above the top of the page's view, which its rows fill.
	outer.scrollTop += area.getBoundingClientRect().top - outer.getBoundingClientRect().top + 200;
	await frames(2);
	const before = outer.scrollTop;
	const row = page.getByTestId('row').nth(8).element();
	const y = row.getBoundingClientRect().top;

	await rerender({ grow: 100 });
	await frames(2);
	expect(outer.scrollTop).toBe(before + 100);
	expect(row.getBoundingClientRect().top).toBe(y);
});

test('the scrollbars and the edge fades change at once under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await render(ScrollAreaHarness, { fade: true });
	const { viewport, bar } = parts();
	expect(getComputedStyle(bar).transitionDuration).not.toBe('0s');
	expect(getComputedStyle(viewport).transitionDuration).not.toBe('0s');

	await commands.emulateReducedMotion(true);
	expect(getComputedStyle(bar).transitionDuration).toBe('0s');
	expect(getComputedStyle(viewport).transitionDuration).toBe('0s');
});

test('unmounting removes every listener and observer it added', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
	const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
	const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
	const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
	const { unmount } = await render(ScrollAreaHarness, { orientation: 'both', wide: true });
	const { viewport } = parts();
	viewport.scrollTop = 50;
	await page.getByTestId('area').hover();
	await expect.element(parts().bar).toHaveAttribute('data-state', 'visible');

	const added = add.mock.calls.map(([type, listener], index) => ({
		target: add.mock.contexts[index],
		type,
		listener
	}));
	expect(added.length).toBeGreaterThan(0);
	expect(observe).toHaveBeenCalledTimes(4);

	await unmount();
	const removed = remove.mock.calls.map(([type, listener], index) => ({
		target: remove.mock.contexts[index],
		type,
		listener
	}));
	const leaked = added.filter(
		(entry) =>
			!removed.some(
				(other) =>
					other.target === entry.target &&
					other.type === entry.type &&
					other.listener === entry.listener
			)
	);
	expect(leaked.map(({ type }) => type)).toEqual([]);
	expect(new Set(disconnect.mock.contexts)).toEqual(new Set(observe.mock.contexts));
});

test('has no axe violations, and the viewport passes scrollable-region-focusable', async () => {
	for (const label of [undefined, 'Snapshots']) {
		const { container, unmount } = await render(ScrollAreaHarness, { label });
		const { viewport } = parts();
		await expect.poll(() => viewport.tabIndex).toBe(0);
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		const focusable = results.passes.find((rule) => rule.id === 'scrollable-region-focusable');
		expect(
			focusable?.nodes.some((node) => node.html.includes('data-slot="scroll-area-viewport"'))
		).toBe(true);
		await unmount();
	}
});

type FocusProps = ComponentProps<typeof ScrollAreaFocusHarness>;
type Focusable = NonNullable<FocusProps['control']>;

const controls = {
	button: ['button', 'Retry'],
	link: ['link', 'View log'],
	input: ['textbox', 'Note']
} as const;

const control = (kind: Focusable) => {
	const [role, name] = controls[kind];
	return page.getByRole(role, { name, exact: true });
};

/** The focus ring's reach outside a standalone control. */
const ringRoom = () =>
	Number.parseFloat(
		computed('inline-size', 'calc(var(--palta-focus-width) + var(--palta-focus-offset))')
	);

/**
 * Renders the focus harness with the middle of its control at the viewport's end, along the
 * area's axis, and returns the viewport and the control.
 */
async function halfShown(props: FocusProps = {}) {
	const result = await render(ScrollAreaFocusHarness, props);
	const across = props.orientation !== 'vertical';
	const { viewport } = parts(across ? 'horizontal' : 'vertical');
	const target = control(props.control ?? 'button').element() as HTMLElement;
	const spacer = page.getByTestId('spacer').element() as HTMLElement;
	const box = rect(target);
	const port = rect(viewport);
	if (across) spacer.style.inlineSize = `${port.right - (box.left + box.right) / 2}px`;
	else spacer.style.blockSize = `${port.bottom - (box.top + box.bottom) / 2}px`;

	const shown = rect(target);
	const [from, to, end] = across
		? [shown.left, shown.right, port.right]
		: [shown.top, shown.bottom, port.bottom];
	expect(from < end && to > end, 'the control is half shown').toBe(true);
	return { ...result, viewport, target };
}

/** Moves focus from the Start field through the viewport's own tab stop to `target`. */
async function tabTo(viewport: HTMLElement, target: HTMLElement) {
	await expect.poll(() => viewport.tabIndex).toBe(0);
	await start().click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();
	await userEvent.tab();
	await expect.element(target).toHaveFocus();
}

test("Tab to a Button or a link half past a horizontal area's end scrolls it just into view, with the ring's room", async () => {
	const ring = ringRoom();
	for (const kind of ['button', 'link'] as const) {
		const { viewport, target, unmount } = await halfShown({ control: kind });
		const top = rect(target).top;

		await tabTo(viewport, target);
		await expect
			.poll(() => rect(target).right + ring - rect(viewport).right, {
				message: `${kind}: the ring's end past the viewport's`
			})
			.toBeLessThanOrEqual(0.5);
		const box = rect(target);
		const port = rect(viewport);
		expect(Math.abs(box.top - top), `${kind}: the page keeps its scroll`).toBeLessThan(0.5);
		// Firefox scrolls about 1px past the nearest position.
		expect(box.right + ring, `${kind}: no further than the end`).toBeGreaterThanOrEqual(
			port.right - 2
		);
		expect(box.left - ring, `${kind}: start`).toBeGreaterThanOrEqual(port.left - 0.5);
		expect(box.top - ring, `${kind}: top`).toBeGreaterThanOrEqual(port.top - 0.5);
		expect(box.bottom + ring, `${kind}: bottom`).toBeLessThanOrEqual(port.bottom + 0.5);
		await unmount();
	}
});

test("Tab to a Button half past a vertical area's bottom scrolls it into view, with the ring's room", async () => {
	const ring = ringRoom();
	const { viewport, target } = await halfShown({ orientation: 'vertical' });
	const areaTop = rect(viewport).top;

	await tabTo(viewport, target);
	await expect
		.poll(() => rect(target).bottom + ring - rect(viewport).bottom, {
			message: "the ring's bottom past the viewport's"
		})
		.toBeLessThanOrEqual(0.5);
	const box = rect(target);
	const port = rect(viewport);
	expect(Math.abs(port.top - areaTop), 'the page keeps its scroll').toBeLessThan(0.5);
	expect(box.top - ring, 'top').toBeGreaterThanOrEqual(port.top - 0.5);
	expect(box.left - ring, 'start').toBeGreaterThanOrEqual(port.left - 0.5);
	expect(box.right + ring, 'end').toBeLessThanOrEqual(port.right + 0.5);
});

test('a click on a half-shown input, and focus a script moves to a half-shown Button after a click, leave the viewport where it was', async () => {
	const input = await halfShown({ control: 'input' });
	await press(control('input'), 0.25);
	await expect.element(input.target).toHaveFocus();
	expect(input.viewport.scrollLeft, 'after a click on the input').toBe(0);
	await input.unmount();

	const { viewport, target } = await halfShown();
	await press(start());
	target.focus({ preventScroll: true });
	await expect.element(target).toHaveFocus();
	expect(viewport.scrollLeft, 'after focus moved by script').toBe(0);
});

test("a viewportClass's scroll-padding adds to the ring's room", async () => {
	const style = document.head.appendChild(document.createElement('style'));
	style.textContent = '.inset-16 { scroll-padding-inline: 16px; }';
	onTestFinished(() => style.remove());
	const room = 16 + ringRoom();
	const { viewport, target } = await halfShown({ viewportClass: 'inset-16' });

	await tabTo(viewport, target);
	await expect
		.poll(() => rect(viewport).right - rect(target).right, { message: 'room after the Button' })
		.toBeGreaterThanOrEqual(room - 0.5);
	// Firefox scrolls about 1px past the nearest position.
	expect(rect(viewport).right - rect(target).right).toBeLessThanOrEqual(room + 2);
});

test('with focusScroll={false}, Tab to a half-shown Button leaves the viewport where it was', async () => {
	const { viewport, target } = await halfShown({ focusScroll: false });

	await tabTo(viewport, target);
	await frames(2);
	expect(viewport.scrollLeft).toBe(0);
});

test("on a faded axis, Tab to a half-shown Button leaves the fade's width after the ring's room", async () => {
	const { viewport, target } = await halfShown({ fade: true });
	const fade = Number.parseFloat(computed('inline-size', 'var(--palta-scroll-area-fade)', target));
	const room = ringRoom() + fade;

	await tabTo(viewport, target);
	await expect
		.poll(() => rect(viewport).right - rect(target).right, { message: 'room after the Button' })
		.toBeGreaterThanOrEqual(room - 0.5);
});

test('a press inside the viewport released outside it leaves the next Tab free to scroll a half-shown Button into view', async () => {
	const ring = ringRoom();
	const { viewport, target } = await halfShown();
	await expect.poll(() => viewport.tabIndex).toBe(0);
	await start().click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(page.getByTestId('spacer')), button: 'down' });
	await commands.mouse({ to: at(start()) });
	await commands.mouse({ button: 'up' });
	await expect.element(viewport).toHaveFocus();
	expect(viewport.scrollLeft, 'the press scrolls nothing').toBe(0);

	await userEvent.tab();
	await expect.element(target).toHaveFocus();
	await expect
		.poll(() => rect(target).right + ring - rect(viewport).right, {
			message: "the ring's end past the viewport's"
		})
		.toBeLessThanOrEqual(0.5);
});

type FieldProps = ComponentProps<typeof ScrollAreaFieldHarness>;

/** Lines of text in a block, from its height and line height. */
const lines = (node: Element) =>
	Math.round(rect(node).height / Number.parseFloat(getComputedStyle(node).lineHeight));

/**
 * Renders the Field harness with the middle of its Input at the viewport's bottom, or at its top
 * with `edge: 'top'`, and returns the viewport, the Field's parts and the Save button.
 */
async function fieldHalfShown(props: FieldProps = {}, edge: 'top' | 'bottom' = 'bottom') {
	const result = await render(ScrollAreaFieldHarness, props);
	const { viewport } = parts();
	const field = page.getByTestId('field').element() as HTMLElement;
	const part = (name: string) => field.querySelector<HTMLElement>(`[data-slot="${name}"]`);
	const label = part('field-label')!;
	const description = part('field-description')!;
	const error = part('field-error')!;
	const input = field.querySelector('input')!;
	const save = page.getByRole('button', { name: 'Save' }).element() as HTMLElement;
	const spacer = page.getByTestId('spacer').element() as HTMLElement;
	const mid = () => (rect(input).top + rect(input).bottom) / 2;
	spacer.style.blockSize = `${rect(viewport).bottom - mid()}px`;
	if (edge === 'top') viewport.scrollTop = mid() - rect(viewport).top;

	const shown = rect(input);
	const end = edge === 'top' ? rect(viewport).top : rect(viewport).bottom;
	expect(shown.top < end && shown.bottom > end, `the Input is half shown at the ${edge}`).toBe(
		true
	);
	expect(lines(label), 'the label wraps to two lines').toBe(2);
	return { ...result, viewport, field, label, description, error, input, save };
}

type FieldParts = Awaited<ReturnType<typeof fieldHalfShown>>;

/** Moves focus to the Input: Tab from the viewport, or Shift+Tab from the Save button. */
async function focusInput({ viewport, input, save }: FieldParts, edge: 'top' | 'bottom') {
	if (edge === 'bottom') return tabTo(viewport, input);
	save.focus({ preventScroll: true });
	await userEvent.tab({ shift: true });
	await expect.element(input).toHaveFocus();
}

/** Whether the Input's box with the ring's room lies inside the viewport. */
function ringInside({ viewport, input }: FieldParts) {
	const port = rect(viewport);
	const box = rect(input);
	const ring = ringRoom();
	return box.top - ring >= port.top - 0.5 && box.bottom + ring <= port.bottom + 0.5;
}

/**
 * The parts of the Field that end outside the viewport: the label's top or the bottom of `last`
 * closer than `room` to its edge, or the Input's box with the ring's room.
 */
function cut(harness: FieldParts, last: HTMLElement, room: number) {
	const port = rect(harness.viewport);
	const out: string[] = [];
	if (rect(harness.label).top < port.top + room - 0.5) out.push('label');
	if (!ringInside(harness)) out.push('input');
	if (rect(last).bottom > port.bottom - room + 0.5) out.push(last.dataset.slot ?? 'last');
	return out;
}

// Firefox scrolls a half-shown control to the middle of the viewport by itself, so there the
// plain area shows the whole Field on any code; Chromium and WebKit leave the description, or on
// Shift+Tab the label, outside it unless the ScrollArea scrolls the Field.
test("Tab down and Shift+Tab up to a half-shown Input bring its Field's label, the Input with the ring's room and the description or error into view", async () => {
	const ring = ringRoom();
	for (const fade of [false, true]) {
		for (const edge of ['bottom', 'top'] as const) {
			const what = `${fade ? 'faded' : 'plain'}, ${edge}`;
			const harness = await fieldHalfShown(fade ? { fade, error: 'Enter a name.' } : {}, edge);
			const { viewport, field, description, error, unmount } = harness;
			const room = fade
				? ring + Number.parseFloat(computed('inline-size', 'var(--palta-scroll-area-fade)', field))
				: 0;
			expect(lines(description), `${what}: the description wraps to two lines`).toBe(2);
			expect(
				rect(field).height + 2 * room,
				`${what}: the Field fits the viewport with its room`
			).toBeLessThanOrEqual(rect(viewport).height);
			const areaTop = rect(viewport).top;

			await focusInput(harness, edge);
			await expect
				.poll(() => cut(harness, fade ? error : description, room), {
					message: `${what}: parts outside the viewport`
				})
				.toEqual([]);
			expect(
				Math.abs(rect(viewport).top - areaTop),
				`${what}: the page keeps its scroll`
			).toBeLessThan(0.5);
			await unmount();
		}
	}
});

/**
 * Scrolls the page so the area shows whole, 20px from the page's bottom edge, or from its top edge
 * with `edge: 'top'`.
 */
function placeArea(viewport: HTMLElement, edge: 'top' | 'bottom') {
	const area = rect(viewport.closest('[data-slot="scroll-area"]')!);
	window.scrollBy(0, edge === 'bottom' ? area.bottom - (innerHeight - 20) : area.top - 20);
	const placed = rect(viewport);
	expect(placed.top >= 0 && placed.bottom <= innerHeight, 'the area shows whole').toBe(true);
}

// The area sits near the page's edge: a scroll that brings in an element taller than the area
// leaves the rest of it hanging past the area and past the page's edge, which scrolls the page.
test("Tab down and Shift+Tab up to a half-shown Input in a Field taller than the area bring its label and the Input with the ring's room into view, and leave the page's scroll", async () => {
	const description =
		'Members see this name in the list, in every notice, in the log of each change and in exported reports. '.repeat(
			4
		);
	for (const edge of ['bottom', 'top'] as const) {
		const harness = await fieldHalfShown({ description, above: 1200 }, edge);
		const { viewport, field, label, input, save, unmount } = harness;
		expect(rect(field).height, 'the Field is taller than the viewport').toBeGreaterThan(
			rect(viewport).height
		);

		let page: number;
		if (edge === 'bottom') {
			await expect.poll(() => viewport.tabIndex).toBe(0);
			await start().click();
			await userEvent.tab();
			await expect.element(viewport).toHaveFocus();
			placeArea(viewport, edge);
			page = scrollY;
			await userEvent.tab();
		} else {
			placeArea(viewport, edge);
			page = scrollY;
			save.focus({ preventScroll: true });
			await userEvent.tab({ shift: true });
		}
		await expect.element(input).toHaveFocus();
		await frames(2);
		expect(scrollY - page, `${edge}: the page's scroll moved by`).toBe(0);
		expect(
			rect(label).top - rect(viewport).top,
			`${edge}: the label's top below the viewport's`
		).toBeGreaterThanOrEqual(-0.5);
		expect(ringInside(harness), `${edge}: the Input with the ring's room inside`).toBe(true);
		await unmount();
	}
});

// Firefox scrolls the half-shown Input to the middle by itself, which leaves room for the error
// on any code; Chromium and WebKit leave the error under the edge unless the Field asks for room.
test('an error set in the same task as a check moves focus to a half-shown Input ends inside the viewport', async () => {
	const harness = await fieldHalfShown({ check: true });
	const { viewport, field, error, input, save } = harness;
	const row = field.querySelector<HTMLElement>('[data-slot="field-error-row"]')!;

	save.focus({ preventScroll: true });
	await userEvent.keyboard('{Enter}');
	await expect.element(input).toHaveFocus();
	await expect.element(row).toHaveAttribute('data-state', 'open');
	await expect.poll(() => rect(row).height, { message: 'the row is open' }).toBeGreaterThan(0);
	expect(lines(error), 'the error is one line').toBe(1);
	await expect
		.poll(() => rect(error).bottom - rect(viewport).bottom, {
			message: "the error's bottom past the viewport's"
		})
		.toBeLessThanOrEqual(0.5);
});

// Each engine scrolls a half-shown text field by itself on Tab: Chromium just far enough to show
// it, WebKit its caret, Firefox to the middle, which shows the whole Field. So Tab with
// focusScroll={false} is checked in Chromium and WebKit only.
test('a click on a half-shown Input, or Tab to it with focusScroll={false}, leaves its Field where it was', async () => {
	const clicked = await fieldHalfShown();
	await press(page.getByRole('textbox', { name: 'Display name shown to every member' }), 0.5, 0.25);
	await expect.element(clicked.input).toHaveFocus();
	await frames(2);
	expect(clicked.viewport.scrollTop, 'after a click on the Input').toBe(0);
	await clicked.unmount();

	if (server.browser === 'firefox') return;
	const { viewport, description, input } = await fieldHalfShown({ focusScroll: false });
	await tabTo(viewport, input);
	await frames(2);
	expect(
		rect(description).bottom,
		"with focusScroll={false}, the description's bottom past the viewport's"
	).toBeGreaterThan(rect(viewport).bottom + 0.5);
});

test('Tab to a Button half past the end of an area inside a marked element in another scroller leaves that scroller where it was', async () => {
	await render(ScrollAreaInGroupHarness);
	const outer = page.getByTestId('outer').element() as HTMLElement;
	const { viewport } = parts();
	const button = page.getByRole('button', { name: 'Retry' }).element() as HTMLElement;
	const spacer = page.getByTestId('spacer').element() as HTMLElement;
	spacer.style.blockSize = `${rect(viewport).bottom - (rect(button).top + rect(button).bottom) / 2}px`;
	outer.scrollTop = 300;
	const port = rect(viewport);
	expect(
		port.top >= rect(outer).top && port.bottom <= rect(outer).bottom,
		'the area shows whole'
	).toBe(true);
	expect(rect(button).bottom > port.bottom, 'the Button is half past the area').toBe(true);

	await expect.poll(() => viewport.tabIndex).toBe(0);
	await start().click();
	// Through every tab stop the engine gives the two scrollers.
	for (let i = 0; i < 3 && document.activeElement !== button; i++) await userEvent.tab();
	await expect.element(button).toHaveFocus();
	await expect
		.poll(() => rect(button).bottom + ringRoom() - rect(viewport).bottom, {
			message: "the ring's bottom past the area's"
		})
		.toBeLessThanOrEqual(0.5);
	expect(outer.scrollTop, 'the outer scroller keeps its scroll').toBe(300);
});
