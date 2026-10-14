import { expect, type Locator, type Page } from '@playwright/test';
import { visibleBox, type Box, type Point } from './geometry.js';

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
