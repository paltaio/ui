import type { CDPSession, Page } from '@playwright/test';
import { frames } from './animation.js';
import { line, type Point } from './geometry.js';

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
