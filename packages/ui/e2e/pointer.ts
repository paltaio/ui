import type { CDPSession, Locator, Page } from '@playwright/test';
import { frames } from './animation.js';
import { line, type Point } from './geometry.js';

/**
 * Whether the element at `p` is `target` or inside it. Chromium moves a tap near a target onto it,
 * so a tap alone cannot show where a hit area ends.
 */
export const hitAt = (target: Locator, p: Point) =>
	target.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), p);

/** Counts the clicks that reach `target` from now on; call the returned function to read them. */
export async function countClicks(target: Locator) {
	const handle = await target.evaluateHandle((el) => {
		const count = { clicks: 0 };
		el.addEventListener('click', () => count.clicks++);
		return count;
	});
	return () => handle.evaluate((count) => count.clicks);
}

/**
 * Moves the mouse through `points`, waiting `pace` frames after each move. Paced, it moves as a
 * hand does when it drags slowly; at a pace of 0 the moves come at once, as in a flick.
 */
export async function mouseThrough(page: Page, points: Point[], pace = 1) {
	for (const p of points) {
		await page.mouse.move(p.x, p.y);
		if (pace > 0) await frames(page, pace);
	}
}

/**
 * From now on, each pointerdown, pointermove and pointerup in the page reads a time stamp `step`
 * milliseconds after the one before, so the speed of a gesture comes from its points, whenever
 * its events land.
 */
export const paceTimeStamps = (page: Page, step: number) =>
	page.evaluate((step) => {
		const descriptor = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp');
		const get = descriptor?.get;
		if (!descriptor || !get) throw new Error('no timeStamp getter');
		const stamps = new WeakMap<Event, number>();
		let last: number | undefined;
		for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
			addEventListener(
				type,
				(event) => {
					const stamp: number = last === undefined ? get.call(event) : last + step;
					stamps.set(event, stamp);
					last = stamp;
				},
				{ capture: true }
			);
		}
		Object.defineProperty(Event.prototype, 'timeStamp', {
			...descriptor,
			get(this: Event) {
				return stamps.get(this) ?? get.call(this);
			}
		});
	}, step);

/** One finger on a touch screen, driven through the Chromium DevTools protocol. */
export class Finger {
	private at: Point = { x: 0, y: 0 };

	private constructor(
		private page: Page,
		private cdp: CDPSession
	) {}

	static async on(page: Page) {
		return new Finger(page, await page.context().newCDPSession(page));
	}

	async down(p: Point) {
		this.at = p;
		await this.cdp.send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [{ x: p.x, y: p.y }]
		});
	}

	/** Moves through `points`, waiting `pace` frames after each move, as `mouseThrough` does. */
	async through(points: Point[], pace = 1) {
		for (const p of points) {
			this.at = p;
			await this.cdp.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [{ x: p.x, y: p.y }]
			});
			if (pace > 0) await frames(this.page, pace);
		}
	}

	/** Moves from where the finger is to `to` in `steps` even steps. */
	async move(to: Point, { steps = 12, pace = 1 } = {}) {
		await this.through(line(this.at, to, steps), pace);
	}

	async up() {
		await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	}

	/** Ends the touch as the system does when it takes it over, with no touchend. */
	async cancel() {
		await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
	}

	async drag(from: Point, to: Point, { steps = 12, pace = 1 } = {}) {
		await this.down(from);
		await this.move(to, { steps, pace });
		await this.up();
	}
}
