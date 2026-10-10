import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ScrollAreaHarness from './ScrollAreaHarness.test.svelte';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function parts(orientation: 'vertical' | 'horizontal' = 'vertical') {
	const area = page.getByTestId('area').element() as HTMLElement;
	const viewport = area.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
	const bar = area.querySelector<HTMLElement>(
		`[data-slot="scroll-area-scrollbar"][data-orientation="${orientation}"]`
	);
	const thumb = bar?.querySelector<HTMLElement>('[data-slot="scroll-area-thumb"]');
	if (!viewport || !bar || !thumb) throw new Error('scroll area parts not rendered');
	return { area, viewport, bar, thumb };
}

/** Space between the scrollbar edge and the track, the padding of the scrollbar. */
const inset = (bar: HTMLElement) => parseFloat(getComputedStyle(bar).paddingTop);

/** The harness cards snap at their start, so a snapped viewport sits on a card edge or the end. */
function snapped(viewport: HTMLElement) {
	const card = viewport.querySelector<HTMLElement>('.card')?.offsetWidth ?? 0;
	const max = viewport.scrollWidth - viewport.clientWidth;
	const position = Math.abs(viewport.scrollLeft);
	return (
		Math.abs(position - max) < 1 || Math.abs(position - Math.round(position / card) * card) < 1
	);
}

/**
 * Records where the pointer is over `node`. Firefox and WebKit land a pointer up to a pixel away
 * from the point asked for, so checks measure from the point it reached.
 */
function trackPointer(node: HTMLElement, axis: 'clientX' | 'clientY') {
	let position = 0;
	const record = (event: PointerEvent) => (position = event[axis]);
	node.addEventListener('pointerdown', record);
	node.addEventListener('pointermove', record);
	return () => position;
}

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
afterEach(async () => {
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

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

test('a viewport joins the tab order only once its content overflows', async () => {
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
});

test('native scrollbars are hidden and take no space', async () => {
	await render(ScrollAreaHarness, { orientation: 'both', wide: true });
	const { viewport } = parts();

	expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
	expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
	expect(viewport.offsetWidth).toBe(viewport.clientWidth);
	expect(viewport.offsetHeight).toBe(viewport.clientHeight);
});

test('the keyboard scrolls the focused viewport, which shows a focus ring', async () => {
	await render(ScrollAreaHarness);
	const { viewport } = parts();
	const max = viewport.scrollHeight - viewport.clientHeight;

	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(viewport).toHaveFocus();
	expect(getComputedStyle(viewport).outlineStyle).toBe('solid');

	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => viewport.scrollTop).toBeGreaterThan(0);
	const afterArrow = viewport.scrollTop;
	await userEvent.keyboard('{PageDown}');
	await expect
		.poll(() => viewport.scrollTop)
		.toBeGreaterThan(afterArrow + viewport.clientHeight / 2);
	await userEvent.keyboard('{End}');
	await expect.poll(() => viewport.scrollTop).toBe(max);
	await userEvent.keyboard('{Home}');
	await expect.poll(() => viewport.scrollTop).toBe(0);
	await userEvent.keyboard(' ');
	await expect.poll(() => viewport.scrollTop).toBeGreaterThan(viewport.clientHeight / 2);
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

test('type hover shows the scrollbar while the pointer is over the area', async () => {
	await render(ScrollAreaHarness, { scrollHideDelay: 200 });
	const { bar } = parts();

	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
	expect(getComputedStyle(bar).pointerEvents).toBe('none');

	await page.getByTestId('area').hover();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	expect(getComputedStyle(bar).pointerEvents).toBe('auto');

	await page.getByText('Outside').hover();
	await sleep(100);
	expect(bar.dataset.state).toBe('visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('type hover also shows the scrollbar while the viewport scrolls', async () => {
	await render(ScrollAreaHarness);
	const { viewport, bar } = parts();

	viewport.scrollTop = 100;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('type scroll shows the scrollbar only while scrolling or while the pointer is on it', async () => {
	await render(ScrollAreaHarness, { type: 'scroll', scrollHideDelay: 300 });
	const { viewport, bar } = parts();

	await page.getByTestId('area').hover({ position: { x: 1, y: 1 } });
	await sleep(50);
	expect(bar.dataset.state).toBe('hidden');

	viewport.scrollTop = 100;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');

	viewport.scrollTop = 0;
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	await page.elementLocator(bar).hover();
	await sleep(600);
	expect(bar.dataset.state).toBe('visible');
});

test('type auto shows the scrollbar whenever the content overflows', async () => {
	const { rerender } = await render(ScrollAreaHarness, { type: 'auto' });
	const { bar } = parts();

	await expect.element(bar).toHaveAttribute('data-state', 'visible');

	await rerender({ type: 'auto', rows: 2 });
	await expect.element(bar).toHaveAttribute('data-state', 'hidden');
});

test('content that fits shows no scrollbar, even on hover', async () => {
	await render(ScrollAreaHarness, { rows: 2 });
	const { bar } = parts();

	await page.getByTestId('area').hover();
	await sleep(100);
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

test('dragging the thumb of a snapping viewport follows the pointer, then snaps on release', async () => {
	await render(ScrollAreaHarness, { orientation: 'horizontal', type: 'auto', snap: true });
	const { viewport, bar, thumb } = parts('horizontal');
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	expect(getComputedStyle(viewport).scrollSnapType).toBe('x mandatory');
	const max = viewport.scrollWidth - viewport.clientWidth;
	const card = viewport.querySelector<HTMLElement>('.card')!.offsetWidth;
	const length = thumb.getBoundingClientRect().width;
	const range = bar.clientWidth - 2 * inset(bar) - length;
	// Where the pointer goes, as a share of the bar, to scroll the thumb center to `position`.
	const pointerFor = (position: number) =>
		(inset(bar) + length / 2 + (position / max) * range) / bar.clientWidth;
	const pointer = trackPointer(bar, 'clientX');
	const selector = page.elementLocator(bar).selector;
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({
		to: { selector: page.elementLocator(thumb).selector, x: 0.5, y: 0.5 },
		button: 'down'
	});
	const grab = pointer() - thumb.getBoundingClientRect().left;
	for (const position of [card * 1.5, card * 4.4, card * 2.6]) {
		await commands.mouse({ to: { selector, x: pointerFor(position), y: 0.5 } });
		await sleep(150);
		const travelled = pointer() - bar.getBoundingClientRect().left - inset(bar) - grab;
		expect(Math.abs(viewport.scrollLeft - (travelled / range) * max)).toBeLessThanOrEqual(1);
		expect(Math.abs(viewport.scrollLeft - position)).toBeLessThan(card / 4);
	}
	await commands.mouse({ button: 'up' });
	await expect.poll(() => snapped(viewport)).toBe(true);
	expect(viewport.style.scrollSnapType).toBe('');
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

test('fade masks only the edges that have more content beyond them', async () => {
	const { rerender } = await render(ScrollAreaHarness, { fade: true });
	const { area, viewport } = parts();
	const size = getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade');
	const fades = () => {
		const style = getComputedStyle(viewport);
		return ['y-start', 'y-end'].map((edge) =>
			style.getPropertyValue(`--palta-scroll-area-fade-${edge}`)
		);
	};

	expect(size).toMatch(/^[1-9]\d*px$/);
	expect(getComputedStyle(viewport).maskImage).not.toBe('none');
	await expect.poll(fades).toEqual(['0px', size]);
	viewport.scrollTop = 100;
	await expect.poll(fades).toEqual([size, size]);
	viewport.scrollTop = viewport.scrollHeight;
	await expect.poll(fades).toEqual([size, '0px']);

	await rerender({ fade: true, rows: 2 });
	await expect.poll(fades).toEqual(['0px', '0px']);
	await rerender({ fade: false, rows: 40 });
	expect(getComputedStyle(viewport).maskImage).toBe('none');
});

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

test('viewportRef holds the viewport, and scrollIntoView moves the thumb', async () => {
	const onViewport = vi.fn();
	await render(ScrollAreaHarness, { type: 'auto', onViewport });
	const { viewport, bar, thumb } = parts();

	expect(onViewport).toHaveBeenLastCalledWith(viewport);
	page.getByTestId('row-40').element().scrollIntoView({ block: 'end' });
	await expect.poll(() => viewport.scrollTop).toBe(viewport.scrollHeight - viewport.clientHeight);
	await expect
		.poll(() => thumb.getBoundingClientRect().bottom)
		.toBeCloseTo(bar.getBoundingClientRect().bottom - inset(bar), 1);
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
