import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass } from './animation.js';
import { scrollTop } from './dom.js';
import { open } from './gallery.js';
import { visibleBox } from './geometry.js';
import { choose, transcript, type Transcript } from './message-scroller.js';

interface Benchmarking {
	MOUSE_INPUT: number;
	smoothScrollByXY(
		dx: number,
		dy: number,
		done: () => void,
		x: number,
		y: number,
		source: number,
		speed: number,
		precise: boolean
	): boolean;
}

type BenchmarkWindow = Window & { chrome?: { gpuBenchmarking?: Benchmarking } };

/**
 * Turns Chromium's mouse wheel one tick of `dy` pixels at the middle of `target`, as an animated,
 * not a precise, wheel scroll. Resolves once the tick is sent.
 */
async function tick(target: Locator, dy: number) {
	const b = await visibleBox(target);
	await target.page().evaluate(
		([x, y, dy]) =>
			new Promise<void>((resolve, reject) => {
				const bench = (window as BenchmarkWindow).chrome?.gpuBenchmarking;
				if (!bench) return reject(new Error('Chromium runs without --enable-gpu-benchmarking'));
				bench.smoothScrollByXY(0, dy, resolve, x, y, bench.MOUSE_INPUT, 100_000, false);
			}),
		[b.x + b.width / 2, b.y + b.height / 2, dy] as const
	);
}

/** Puts the transcript at its end at once and waits until the root says so. */
async function toEnd(t: Transcript) {
	await t.viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
	await expect(t.root).toHaveAttribute('data-at-end');
	await frames(t.root.page(), 5);
}

/**
 * Streams at `speed`, and from the end, ten times, turns the wheel up by `ticks` ticks. Resolves
 * to whether each try left the end.
 */
async function wheelsAway(page: Page, speed: string, ticks: number) {
	const t = transcript(page, 'streaming');
	await t.viewport.scrollIntoViewIfNeeded();
	await choose(t.region, 'Speed', speed);
	await t.button('Start stream').click();
	await expect(t.button('Stop stream')).toHaveAttribute('aria-pressed', 'true');
	const left: boolean[] = [];
	for (let i = 0; i < 10; i++) {
		await toEnd(t);
		for (let n = 0; n < ticks; n++) await tick(t.viewport, -300);
		await pass(page, 600);
		left.push((await t.root.getAttribute('data-at-end')) === null);
	}
	await t.button('Stop stream').click();
	return left;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/message-scroller');
});

test('a tick of the wheel scrolls with animation', { tag: '@motion' }, async ({ page }) => {
	const t = transcript(page, 'streaming');
	await t.viewport.scrollIntoViewIfNeeded();
	await toEnd(t);
	const from = await scrollTop(t.viewport);
	await t.viewport.evaluate((el) => {
		const w = window as Window & { offsets?: number[] };
		const offsets: number[] = (w.offsets = []);
		const step = () => {
			offsets.push(el.scrollTop);
			if (offsets.length < 60) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	});
	await tick(t.viewport, -300);
	await frames(page, 60);
	const offsets = await page.evaluate(
		() => (window as Window & { offsets?: number[] }).offsets ?? []
	);
	const to = offsets.at(-1) ?? from;
	expect(from - to, 'the tick scrolled up').toBeGreaterThan(100);
	expect(
		offsets.filter((top) => top < from - 1 && top > to + 1).length,
		'frames mid-scroll'
	).toBeGreaterThan(1);
});

test(
	'at twenty chunks a second, every single tick of the wheel leaves the end',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(120_000);
		expect(await wheelsAway(page, 'Twenty chunks per second', 1)).toEqual(Array(10).fill(true));
	}
);

test(
	'at one chunk per frame, every two ticks of the wheel leave the end',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(120_000);
		expect(await wheelsAway(page, 'One chunk per frame', 2)).toEqual(Array(10).fill(true));
	}
);
