import type { Locator, Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { rect, type Box, type Point } from './geometry.js';

/** How far the painting of a box reaches past each of its sides, in CSS pixels. */
export interface Reach {
	top: number;
	right: number;
	bottom: number;
	left: number;
	/** Device pixels per CSS pixel in the screenshot. */
	scale: number;
}

/** A channel step larger than this is paint; smaller steps are the tail of a blurred shadow. */
const step = 6;

/** A PNG screenshot decoded to RGBA bytes in device pixels. */
export function decode(page: Page, png: Buffer) {
	return page.evaluate(async (base64) => {
		const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
		const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
			colorSpaceConversion: 'none',
			premultiplyAlpha: 'none'
		});
		const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
		if (!context) throw new Error('no 2d context');
		context.drawImage(bitmap, 0, 0);
		const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
		return { width: bitmap.width, height: bitmap.height, data: [...data] };
	}, png.toString('base64'));
}

/** A screenshot of part of the viewport, decoded to RGBA bytes in device pixels. */
async function capture(page: Page, clip: Box) {
	return decode(page, await page.screenshot({ clip, animations: 'disabled' }));
}

interface ReachOptions {
	/** How far outside the box the lines start, in CSS pixels. */
	margin?: number;
	/** Count only steps that brighten: drop shadows only darken. */
	lighter?: boolean;
	/**
	 * A point on the surface around the box. With it, each line is read from the middle of the box
	 * outward, and the painting ends where the line first reaches the color of this point.
	 */
	ground?: Point;
}

/**
 * How far the pixels painted around `box` reach past each side of it, in CSS pixels: 0 or less
 * when they stay inside. Each side is read on the line through the middle of the box. By default
 * the line runs from `margin` pixels outside the box inward, and the painting starts at the first
 * pixel that steps away from the one the line starts on. An engine rounds a box that lies between
 * device pixels as a whole, so one side can read up to half a CSS pixel outside and the other as
 * far inside; the sum of two opposite sides holds.
 */
export async function reach(
	page: Page,
	box: Box,
	{ margin = 3, lighter = true, ground }: ReachOptions = {}
): Promise<Reach> {
	const left = Math.floor(box.x) - margin;
	const top = Math.floor(box.y) - margin;
	const clip = {
		x: left,
		y: top,
		width: Math.ceil(box.x + box.width) + margin - left,
		height: Math.ceil(box.y + box.height) + margin - top
	};
	const image = await capture(page, clip);
	const scale = image.width / clip.width;
	const at = (x: number, y: number) =>
		image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3);
	const differs = (pixel: number[], from: number[]) =>
		pixel.some((c, i) => (lighter ? c - from[i] : Math.abs(c - from[i])) > step);
	const surface = ground ? await colorAt(page, ground) : null;
	/** Where the painting starts on a line of points that runs from outside the box to its middle. */
	const start = (points: [number, number][]) => {
		if (!surface) {
			const index = points.findIndex((p) => differs(at(...p), at(...points[0])));
			return index === -1 ? Infinity : index;
		}
		return points.findLastIndex((p) => !differs(at(...p), surface)) + 1;
	};

	const column = Math.round((box.x + box.width / 2 - clip.x) * scale);
	const row = Math.round((box.y + box.height / 2 - clip.y) * scale);
	const down = Array.from({ length: row }, (_, y): [number, number] => [column, y]);
	const up = Array.from({ length: image.height - row }, (_, i): [number, number] => [
		column,
		image.height - 1 - i
	]);
	const right = Array.from({ length: column }, (_, x): [number, number] => [x, row]);
	const leftward = Array.from({ length: image.width - column }, (_, i): [number, number] => [
		image.width - 1 - i,
		row
	]);

	const boxTop = (box.y - clip.y) * scale;
	const boxBottom = (box.y + box.height - clip.y) * scale;
	const boxLeft = (box.x - clip.x) * scale;
	const boxRight = (box.x + box.width - clip.x) * scale;
	return {
		top: (boxTop - start(down)) / scale,
		bottom: (image.height - start(up) - boxBottom) / scale,
		left: (boxLeft - start(right)) / scale,
		right: (image.width - start(leftward) - boxRight) / scale,
		scale
	};
}

/** `reach` for the border box of an element, once nothing on the page moves. */
export async function reachOf(target: Locator, options?: ReachOptions) {
	await target.scrollIntoViewIfNeeded();
	await waitForStillPage(target.page());
	return reach(target.page(), await rect(target), options);
}

/**
 * How much wider and taller than the box its painting is, for a failure message: empty when both
 * are within a device pixel of the box, which is as far as rounding a box to device pixels goes.
 */
export function grown({ top, right, bottom, left, scale }: Reach) {
	const sizes = { width: left + right, height: top + bottom };
	return Object.entries(sizes)
		.filter(([, px]) => px * scale > 1)
		.map(([size, px]) => `${size} ${Math.round(px * 10) / 10}px`)
		.join(', ');
}

/**
 * The brightness of each device pixel on a straight line from `from` to `to`, CSS pixels: a row
 * when the two share `y`, otherwise a column at `from.x`. `scale` is device pixels per CSS pixel.
 */
export async function brightnessAlong(page: Page, from: Point, to: Point) {
	const across = from.y === to.y;
	const clip = across
		? {
				x: Math.floor(from.x),
				y: Math.floor(from.y),
				width: Math.ceil(to.x) - Math.floor(from.x),
				height: 1
			}
		: {
				x: Math.floor(from.x),
				y: Math.floor(from.y),
				width: 1,
				height: Math.ceil(to.y) - Math.floor(from.y)
			};
	const image = await capture(page, clip);
	const at = (x: number, y: number) => {
		const i = (y * image.width + x) * 4;
		return (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3;
	};
	const values = across
		? Array.from({ length: image.width }, (_, x) => at(x, Math.floor(image.height / 2)))
		: Array.from({ length: image.height }, (_, y) => at(Math.floor(image.width / 2), y));
	return { values, scale: image.width / clip.width };
}

/**
 * The lines a strip of pixels crosses, as [start, end) indices: runs brighter than the runs on both
 * sides of them by more than `by`. Pixels within `by` of the run they follow join it.
 */
export function lines(strip: number[], by = 3) {
	const runs: { value: number; start: number; end: number }[] = [];
	strip.forEach((value, i) => {
		const last = runs.at(-1);
		if (last && Math.abs(value - last.value) <= by) last.end = i + 1;
		else runs.push({ value, start: i, end: i + 1 });
	});
	return runs
		.filter(
			(run, i) =>
				i > 0 &&
				i < runs.length - 1 &&
				run.value - runs[i - 1].value > by &&
				run.value - runs[i + 1].value > by
		)
		.map(({ start, end }) => [start, end] as const);
}

/** The color of the device pixel at the top left of a CSS point, as RGB bytes. */
export async function colorAt(page: Page, point: Point) {
	const clip = { x: Math.floor(point.x), y: Math.floor(point.y), width: 1, height: 1 };
	return (await capture(page, clip)).data.slice(0, 3);
}

/** The relative luminance of an sRGB pixel, from 0 for black to 1 for white. Alpha is ignored. */
export function luminance(rgb: number[]) {
	const [r, g, b] = rgb.slice(0, 3).map((byte) => {
		const c = byte / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of two sRGB pixels, from 1 to 21. */
export function contrast(a: number[], b: number[]) {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
}
