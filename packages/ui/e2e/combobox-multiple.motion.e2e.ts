import { expect, test, type Page } from '@playwright/test';
import { pass, stretchDurations, waitForAnimations } from './animation.js';
import {
	chipFrame,
	chipIn,
	chipMotionMs,
	chipSettleMs,
	expectHandover,
	expectMovesOnPaths,
	handoverFrame,
	parkMouse,
	present,
	stopWatchingList,
	watchHandover,
	watchList,
	type ChipFrame,
	type ListFrame
} from './chips.js';
import { highlighted } from './controls.js';
import { example, open } from './gallery.js';
import { between, expectRising, press, record, type Frame } from './motion.js';

function stops(page: Page) {
	const region = example(page, 'Multiple values');
	const input = region.getByRole('combobox', { name: 'Stops', exact: true });
	return {
		input,
		box: region.locator('[data-slot="combobox"]'),
		list: page.getByRole('listbox', { name: 'Stops', exact: true }),
		content: page.locator('[data-slot="combobox-content"]'),
		/** The gallery's line under the example, which lists the codes picked. */
		line: region.locator('p[role="status"]')
	};
}

type Stops = ReturnType<typeof stops>;

/** Focuses the field with the mouse away from it and opens the list from the keyboard. */
async function openList(page: Page, t: Stops) {
	await t.input.focus();
	await parkMouse(page);
	await page.keyboard.press('ArrowDown');
	await expect(t.list).toBeVisible();
	await waitForAnimations(t.content);
}

/**
 * Types `code` and waits until the option of that code is the highlighted one, then for the frames
 * headless WebKit holds back after typed keys, so a recording that follows sees every frame.
 */
async function find(page: Page, t: Stops, code: string) {
	await page.keyboard.type(code.toLowerCase());
	await expect.poll(() => highlighted(t.input)).toBe(code);
	await pass(page, 500);
}

/**
 * Fails unless the box's height passes through more than two frames between its two heights, and
 * the list keeps its gap to the box's bottom edge within a pixel in every reading of the box,
 * one of them on the way. Headless WebKit can deliver few of the observer's readings under load;
 * the frames of the box come from `record`.
 */
function expectListFollows(box: Frame<ChipFrame>[], frames: ListFrame[], label: string) {
	const heights = box.map((f) => f.value.height);
	expect(
		between(heights, heights[0], heights.at(-1)!).length,
		`${label}: frames with the box on its way`
	).toBeGreaterThan(2);
	const gaps = frames.map((f) => f.listTop - f.boxBottom);
	expect(gaps[0], `${label}: the list sits under the box`).toBeGreaterThanOrEqual(0);
	expect(gaps[0], `${label}: the list sits under the box`).toBeLessThan(16);
	expect(
		gaps.filter((gap) => Math.abs(gap - gaps[0]) > 1),
		`${label}: readings with the list off the box's edge`
	).toEqual([]);
	const tops = frames.map((f) => f.listTop);
	expect(Math.abs(tops.at(-1)! - tops[0]), `${label}: the list moved a line`).toBeGreaterThan(20);
	expect(
		between(tops, tops[0], tops.at(-1)!).length,
		`${label}: readings with the list on its way`
	).toBeGreaterThan(0);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/combobox');
	await stretchDurations(page, chipMotionMs(page));
});

test(
	'the first pick into an empty field fades its chip in and settles it into place over several frames',
	{ tag: '@motion' },
	async ({ page }) => {
		const t = stops(page);
		await openList(page, t);
		await find(page, t, 'LIS');

		const frames = await record(t.box, chipFrame, () => press(page, 'Enter'), chipSettleMs(page));
		await expect(t.line).toHaveText('LIS');

		const lisbon = present(chipIn(frames, 'Lisbon'));
		const opacity = lisbon.map((chip) => chip.shown);
		expect(opacity[0], 'below full opacity when it appears').toBeLessThan(95);
		expectRising(opacity);
		expect(between(opacity, 0, 100).length, 'frames fading in').toBeGreaterThan(2);
		expect(opacity.at(-1), 'shown at the end').toBeGreaterThan(99);
		const end = lisbon[lisbon.length - 1];
		const dy = lisbon.map((chip) => chip.y - end.y);
		expect(Math.min(...dy), 'starts above its place').toBeLessThan(-2);
		expect(Math.min(...dy), 'at most 4px above its place').toBeGreaterThan(-4.5);
		expectRising(dy);
		expect(between(dy, -4, 0, 0.5).length, 'frames settling').toBeGreaterThan(2);
		for (const chip of lisbon)
			expect(Math.abs(chip.x - end.x), 'its inline place').toBeLessThan(0.5);
		expectMovesOnPaths(frames);
	}
);

test(
	"the open list moves with the box's edge in every painted frame, over several frames, as a pick wraps the chips and as a removal unwraps them",
	{ tag: '@motion' },
	async ({ page }) => {
		const t = stops(page);
		// Near the top of the window, so the list opens under the box with room to grow.
		await t.box.evaluate((el) => el.scrollIntoView({ block: 'start' }));
		await openList(page, t);
		for (const code of ['AKL', 'CUN']) {
			await find(page, t, code);
			await page.keyboard.press('Enter');
		}
		await expect(t.line).toHaveText('AKL, CUN');
		await waitForAnimations(t.box);
		await find(page, t, 'DUS');

		await watchList(t.box, t.content);
		const grow = await record(t.box, chipFrame, () => press(page, 'Enter'), chipSettleMs(page));
		const growList = await stopWatchingList(page);
		await expect(t.line).toHaveText('AKL, CUN, DUS');
		await expect(t.list).toBeVisible();
		const grown = grow.map((f) => f.value.height);
		expect(grown.at(-1)! - grown[0], 'the box grew by a line').toBeGreaterThan(20);
		expectListFollows(grow, growList, 'the pick');
		expectMovesOnPaths(grow);

		await watchList(t.box, t.content);
		const shrink = await record(
			t.box,
			chipFrame,
			() => press(page, 'Backspace'),
			chipSettleMs(page)
		);
		const shrinkList = await stopWatchingList(page);
		await expect(t.line).toHaveText('AKL, CUN');
		await expect(t.list).toBeVisible();
		expectListFollows(shrink, shrinkList, 'the removal');
		expectMovesOnPaths(shrink);
	}
);

test(
	'typed text hands over to the chip its pick adds, with no frame that shows neither',
	{ tag: '@motion' },
	async ({ page }) => {
		const t = stops(page);
		await openList(page, t);
		await find(page, t, 'LIS');
		await watchHandover(page, 'lis', 'Lisbon');

		const frames = await record(
			t.box,
			handoverFrame,
			() => press(page, 'Enter'),
			chipSettleMs(page)
		);
		expectHandover(frames, 'a pick');
	}
);
