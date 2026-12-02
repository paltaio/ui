import { expect, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { center, rect, sameBox, visibleBox, type Box, type Point } from './geometry.js';
import { hitAt } from './pointer.js';

/** Finds page buttons also while a dialog makes the page inert. */
export const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

/** Opens a dialog with a click on the page button `trigger`, and returns the dialog named `name`. */
export async function openDialog(page: Page, trigger: string, name = trigger) {
	await button(page, trigger).click();
	const dialog = page.getByRole('dialog', { name });
	await expect(dialog).toBeVisible();
	return dialog;
}

/** The element's box on each of the next `count` frames; `null` once it has left the page. */
export function track(locator: Locator, count: number) {
	return locator.evaluate(
		(el, n) =>
			new Promise<(Box | null)[]>((resolve) => {
				const out: (Box | null)[] = [];
				const step = () => {
					const r = el.getBoundingClientRect();
					out.push(el.isConnected ? { x: r.x, y: r.y, width: r.width, height: r.height } : null);
					if (out.length < n) requestAnimationFrame(step);
					else resolve(out);
				};
				requestAnimationFrame(step);
			}),
		count
	);
}

interface Press {
	under: boolean;
	inside: boolean;
	closing: boolean;
	shown: number;
}

/**
 * Starts the exit of `content` with `close`, then presses at `point`, a spot inside it. Fails
 * unless the press comes while the content closes and still shows, and lands on the page element
 * that is under the content at that spot.
 */
export async function expectPressThrough(
	content: Locator,
	point: Point,
	close: () => Promise<unknown>
) {
	const page = content.page();
	const node = await content.elementHandle();
	await node.evaluate((el, { x, y }) => {
		const under = document.elementsFromPoint(x, y).find((other) => !el.contains(other));
		if (!under) throw new Error('nothing under the content');
		under.setAttribute('data-e2e-under', '');
	}, point);
	await close();
	await node.evaluate((el) => {
		addEventListener(
			'click',
			(event) => {
				const target = event.target as Element;
				const visible = el.isConnected && el.checkVisibility({ visibilityProperty: true });
				(window as Window & { pressed?: Press }).pressed = {
					under: target.hasAttribute('data-e2e-under'),
					inside: el.contains(target),
					closing: el.getAttribute('data-state') === 'closed',
					shown: visible ? Number(getComputedStyle(el).opacity) * 100 : 0
				};
			},
			{ capture: true, once: true }
		);
	});
	await page.mouse.click(point.x, point.y);
	const pressed = await page.evaluate(() => (window as Window & { pressed?: Press }).pressed);
	if (!pressed) throw new Error('no click reached the page');
	expect(pressed.closing, 'the press came while it closed').toBe(true);
	expect(pressed.shown, 'the press came while it still showed').toBeGreaterThan(0);
	expect(pressed.inside, 'the closing content took the press').toBe(false);
	expect(pressed.under, 'the press reached the page under the content').toBe(true);
}

/** Starts an endless animation inside `content`, as a spinner in it runs. */
export const spin = (content: Locator) =>
	content.evaluate((el) => {
		const dot = document.createElement('span');
		dot.style.display = 'inline-block';
		el.append(dot);
		dot.animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
			duration: 840,
			iterations: Infinity
		});
	});

/** The box of the element stays the same over `count` frames. */
export async function expectStill(locator: Locator, count = 10) {
	const boxes = await track(locator, count);
	for (const box of boxes) expect(box).toEqual(boxes[0]);
}

export async function viewport(page: Page) {
	return page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
}

/** The box lies inside the viewport with `margin` pixels to spare on every side. */
export async function expectInViewport(page: Page, box: Box, margin = 0) {
	const vp = await viewport(page);
	expect(box.x).toBeGreaterThanOrEqual(margin - 0.5);
	expect(box.y).toBeGreaterThanOrEqual(margin - 0.5);
	expect(box.x + box.width).toBeLessThanOrEqual(vp.width - margin + 0.5);
	expect(box.y + box.height).toBeLessThanOrEqual(vp.height - margin + 0.5);
}

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Align = 'start' | 'center' | 'end';

/**
 * The panel sits on `side` of the trigger, `offset` pixels away, aligned with it as `align` says
 * (left-to-right).
 */
export function expectPlaced(panel: Box, trigger: Box, side: Side, offset: number, align?: Align) {
	const gap = {
		top: trigger.y - (panel.y + panel.height),
		bottom: panel.y - (trigger.y + trigger.height),
		left: trigger.x - (panel.x + panel.width),
		right: panel.x - (trigger.x + trigger.width)
	}[side];
	expect(gap, `distance from the trigger on its ${side}`).toBeCloseTo(offset, 0);
	if (!align) return;
	const vertical = side === 'top' || side === 'bottom';
	const [p, t] = vertical
		? [
				[panel.x, panel.width],
				[trigger.x, trigger.width]
			]
		: [
				[panel.y, panel.height],
				[trigger.y, trigger.height]
			];
	const edge = { start: 0, center: 0.5, end: 1 }[align];
	expect(p[0] + p[1] * edge, `${align} alignment`).toBeCloseTo(t[0] + t[1] * edge, 0);
}

const opposites: Record<Side, Side> = {
	top: 'bottom',
	bottom: 'top',
	left: 'right',
	right: 'left'
};

/** The scroll container of the gallery's page content. */
export const inset = (page: Page) => page.locator('.palta-sidebar-inset').first();

export interface Attached {
	/** Distance from the trigger's edge to the content's facing edge, on the content's side. */
	gap: number;
	/** Offset of the content's start edge from the trigger's, along that side. */
	along: number;
	/** The gallery content's scroll offset. */
	scrolled: number;
}

/**
 * Scrolls the gallery's content `px` pixels a frame for `count` frames, then back, each scroll
 * written in a task between frames, and returns where `content` sits next to `trigger` in every
 * painted frame from just before the first scroll to a few frames after the last. Each frame is
 * sampled after its layout, in a `ResizeObserver` callback on a probe the sampler resizes in an
 * animation frame callback, so position updates queued for that frame have run. Scrolls toward
 * the end of the content when it has the room, else toward the start.
 */
export async function attachedWhileScrolling(
	content: Locator,
	trigger: Locator,
	px = 10,
	count = 10
) {
	return content.evaluate(
		(el, { trigger, px, count }) =>
			new Promise<Attached[]>((resolve, reject) => {
				const scroller = document.querySelector<HTMLElement>('.palta-sidebar-inset');
				if (!scroller) return reject(new Error('no gallery scroll container'));
				const panel = el.closest('[data-side]') ?? el;
				const side = panel.getAttribute('data-side');
				const room = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
				const distance = px * count;
				const dir = room >= distance ? 1 : scroller.scrollTop >= distance ? -1 : 0;
				if (!dir) return reject(new Error(`no room to scroll ${distance}px`));
				const out: Attached[] = [];
				const sample = () => {
					const c = panel.getBoundingClientRect();
					const t = trigger.getBoundingClientRect();
					const gap =
						side === 'top'
							? t.top - c.bottom
							: side === 'left'
								? t.left - c.right
								: side === 'right'
									? c.left - t.right
									: c.top - t.bottom;
					const along = side === 'left' || side === 'right' ? c.top - t.top : c.left - t.left;
					out.push({ gap, along, scrolled: scroller.scrollTop });
				};
				const probe = document.createElement('div');
				probe.style.cssText = 'position: fixed; top: 0; left: -10px; width: 1px; height: 1px';
				document.body.append(probe);
				const observer = new ResizeObserver(sample);
				observer.observe(probe);
				let frame = 0;
				const step = () => {
					frame++;
					probe.style.width = `${1 + (frame % 2)}px`;
					if (frame <= 2 * count) {
						const delta = frame <= count ? dir * px : -dir * px;
						setTimeout(() => scroller.scrollBy({ top: delta, behavior: 'instant' }));
					}
					if (frame < 2 * count + 6) requestAnimationFrame(step);
					else
						requestAnimationFrame(() => {
							observer.disconnect();
							probe.remove();
							resolve(out);
						});
				};
				requestAnimationFrame(step);
			}),
		{ trigger: await trigger.elementHandle(), px, count }
	);
}

/**
 * Fails unless the content kept its resting place next to the trigger, within 1px, in every
 * sampled frame, and the gallery content scrolled the whole way and back.
 */
export function expectAttached(values: Attached[], px = 10, count = 10) {
	const [rest] = values;
	if (!rest) throw new Error('no frames sampled');
	const moved = values.filter(
		(v) => Math.abs(v.gap - rest.gap) > 1 || Math.abs(v.along - rest.along) > 1
	);
	expect(
		moved.map((v) => [Math.round(v.gap - rest.gap), Math.round(v.along - rest.along)]),
		'frames with the content off its place next to the trigger'
	).toEqual([]);
	const offsets = values.map((v) => v.scrolled - rest.scrolled);
	expect(Math.max(...offsets.map(Math.abs)), 'scrolled the whole way').toBeCloseTo(px * count, 0);
	expect(offsets.at(-1), 'scrolled back').toBeCloseTo(0, 0);
}

/** Appends a viewport's height of empty room to the page's scroller, past its last example. */
export const addScrollRoom = (page: Page) =>
	inset(page).evaluate((el) => {
		const room = document.createElement('div');
		room.style.cssText = 'flex: none; block-size: 100vh';
		el.append(room);
	});

/** Scrolls the page to bring `target` as close as it goes to `distance` pixels from an edge. */
export async function bringNear(
	page: Page,
	target: Locator,
	edge: 'top' | 'bottom',
	distance: number
) {
	const box = await visibleBox(target);
	const vp = await viewport(page);
	const delta = edge === 'top' ? box.y - distance : box.y + box.height - (vp.height - distance);
	await inset(page).evaluate((el, d) => {
		el.scrollTop += d;
	}, delta);
}

/**
 * The side a panel of size `panel` should take next to `trigger`: `side` when the panel and its
 * offset fit there with 8px to spare, else the opposite side.
 */
export async function sideWithRoom(
	page: Page,
	trigger: Box,
	panel: Box,
	side: Side,
	offset: number
) {
	const vp = await viewport(page);
	const room = {
		top: trigger.y - 8,
		bottom: vp.height - (trigger.y + trigger.height) - 8,
		left: trigger.x - 8,
		right: vp.width - (trigger.x + trigger.width) - 8
	}[side];
	const needed = (side === 'top' || side === 'bottom' ? panel.height : panel.width) + offset;
	return room >= needed ? side : opposites[side];
}

/**
 * Clicks `target` with the mouse at its middle, waits for `settled` and for the page to hold
 * still. Fails unless `target` kept its box and `panel` its `edge`, within half a pixel, and the
 * element under the click point is still `target` or inside it. Returns the panel's box before
 * and after.
 */
export async function expectHeldUnderPress(
	target: Locator,
	panel: Locator,
	edge: 'top' | 'bottom',
	settled: () => Promise<unknown>
) {
	const page = target.page();
	const pressed = await rect(target);
	const before = await rect(panel);
	const at = center(pressed);
	await page.mouse.click(at.x, at.y);
	await settled();
	await waitForStillPage(page);
	const after = await rect(panel);
	const now = await rect(target);
	expect(
		sameBox(now, pressed, 0.5),
		`the pressed button: ${JSON.stringify(pressed)} then ${JSON.stringify(now)}`
	).toBe(true);
	const y = (box: Box) => (edge === 'top' ? box.y : box.y + box.height);
	const moved = y(after) - y(before);
	expect(Math.abs(moved), `the panel's ${edge} edge moved ${moved}px`).toBeLessThanOrEqual(0.5);
	expect(await hitAt(target, at), 'the pressed button is under the press point').toBe(true);
	return { before, after };
}
