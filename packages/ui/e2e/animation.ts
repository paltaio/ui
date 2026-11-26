import { expect, type Locator, type Page } from '@playwright/test';

/** Waits for the page to render `count` frames. */
export function frames(page: Page, count = 1) {
	return page.evaluate(
		(n) =>
			new Promise<void>((resolve) => {
				const step = (left: number) =>
					left === 0 ? resolve() : requestAnimationFrame(() => step(left - 1));
				step(n);
			}),
		count
	);
}

/** Waits until `ms` milliseconds have passed in the page since `since`, or since now. */
export async function pass(page: Page, ms: number, since?: number) {
	const from = since ?? (await page.evaluate(() => performance.now()));
	await page.waitForFunction((end) => performance.now() >= end, from + ms);
}

/**
 * Sets the fast and quick durations to `ms` milliseconds, which slows the overlays opening and
 * closing enough for a test to act in the middle.
 */
export const stretchDurations = (page: Page, ms: number) =>
	page.addStyleTag({
		content: `:root { --palta-duration-fast: ${ms}ms; --palta-duration-quick: ${ms}ms; }`
	});

/** Waits for the animations and transitions on the element and its descendants to end. */
export const waitForAnimations = (el: Locator) =>
	el.evaluate((node) =>
		Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null)))
	);

/**
 * Waits until no finite animation on the document timeline runs on the page. An animation on a
 * scroll or view timeline moves only with scrolling and runs for as long as its scroller
 * overflows, so it does not count.
 */
export async function waitForStillPage(page: Page) {
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					document
						.getAnimations()
						.filter(
							(a) =>
								a.playState === 'running' &&
								a.timeline === document.timeline &&
								a.effect?.getComputedTiming().iterations !== Infinity
						).length
			)
		)
		.toBe(0);
}

/**
 * The animations of the element, its pseudo-elements and its subtree that run and take time. The
 * 1ms of an empty end marker does not count.
 */
export const running = (locator: Locator) =>
	locator.evaluate(
		(el) =>
			el
				.getAnimations({ subtree: true })
				.filter(
					(a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 1
				).length
	);
