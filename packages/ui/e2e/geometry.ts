import type { Locator } from '@playwright/test';

export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface Point {
	x: number;
	y: number;
}

/** The element's border box in viewport coordinates. */
export const rect = (el: Locator): Promise<Box> =>
	el.evaluate((node) => {
		const r = node.getBoundingClientRect();
		return { x: r.x, y: r.y, width: r.width, height: r.height };
	});

/** The element's border box in viewport coordinates, rounded to a tenth of a pixel. */
export const box = (el: Locator): Promise<Box> =>
	el.evaluate((node) => {
		const r = node.getBoundingClientRect();
		const round = (v: number) => Math.round(v * 10) / 10;
		return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) };
	});

/** The element's box as Playwright reports it; throws when the element is not visible. */
export async function visibleBox(locator: Locator): Promise<Box> {
	const b = await locator.boundingBox();
	if (!b) throw new Error('the element is not visible');
	return b;
}

/** The border box of each element the locator matches, in page order. */
export const boxes = (loc: Locator) =>
	loc.evaluateAll((els) =>
		els.map((el) => {
			const r = el.getBoundingClientRect();
			return { x: r.x, y: r.y, width: r.width, height: r.height };
		})
	);

/** Like `boxes`, relative to `origin`, so scrolling the page does not change them. */
export async function boxesIn(loc: Locator, origin: Locator): Promise<Box[]> {
	const base = await rect(origin);
	return (await boxes(loc)).map((b) => ({ ...b, x: b.x - base.x, y: b.y - base.y }));
}

/** The middle of a box. */
export const center = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Whether `inner` lies inside `outer`, give or take half a pixel. */
export const within = (inner: Box, outer: Box) =>
	inner.x >= outer.x - 0.5 &&
	inner.y >= outer.y - 0.5 &&
	inner.x + inner.width <= outer.x + outer.width + 0.5 &&
	inner.y + inner.height <= outer.y + outer.height + 0.5;

/** Whether two boxes match within `tolerance` pixels on every edge. */
export const sameBox = (a: Box, b: Box, tolerance = 1) =>
	Math.abs(a.x - b.x) <= tolerance &&
	Math.abs(a.y - b.y) <= tolerance &&
	Math.abs(a.x + a.width - (b.x + b.width)) <= tolerance &&
	Math.abs(a.y + a.height - (b.y + b.height)) <= tolerance;

/** `count` points from `from` to `to`, `from` excluded. */
export function line(from: Point, to: Point, count: number): Point[] {
	return Array.from({ length: count }, (_, i) => ({
		x: from.x + ((to.x - from.x) * (i + 1)) / count,
		y: from.y + ((to.y - from.y) * (i + 1)) / count
	}));
}
