import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { expectHeading, film, retime } from './dialog.js';
import { scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, line, visibleBox, type Box, type Point } from './geometry.js';
import { Drag, record, type Frame } from './motion.js';
import { button, expectStill, openDialog, track, viewport, type Side } from './overlay.js';
import { Finger, mouseThrough, paceTimeStamps } from './pointer.js';
import { pixels } from './tokens.js';

const capital = (side: Side) => side[0].toUpperCase() + side.slice(1);

/** The sheet comes back to where it rested; a spring can take a few frames. */
async function backAtRest(dialog: Locator, rest: Box) {
	await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
	await expect.poll(async () => (await visibleBox(dialog)).y).toBeCloseTo(rest.y, 0);
}

interface Spot {
	connected: boolean;
	state: string | null;
	x: number;
	y: number;
}

/** Where a dialog is and its state, for `record`. */
const spot = (el: Element): Spot => {
	const r = el.getBoundingClientRect();
	return { connected: el.isConnected, state: el.getAttribute('data-state'), x: r.x, y: r.y };
};

/**
 * Fails unless a sheet released while moving fast toward its edge goes on from the release point
 * at no less than the speed it had over its last frames, `offset` being its distance from rest
 * toward the edge. Up to two frames held at the release point, while the browser starts the exit,
 * are allowed.
 */
function expectThrown(frames: Frame<Spot>[], offset: (s: Spot) => number, size: number) {
	const open = frames.findLastIndex((f) => f.value.state === 'open');
	const at = (f: Frame<Spot>) => offset(f.value);
	// The last frame the drag moved the sheet, and its speed over the six frames before.
	const moved = frames.findLastIndex((f, i) => i <= open && i > 0 && at(f) !== at(frames[i - 1]));
	expect(moved, 'frames of the drag').toBeGreaterThan(6);
	const [a, b] = [frames[moved - 6], frames[moved]];
	const speed = (at(b) - at(a)) / (b.t - a.t);
	expect(speed, 'pixels per millisecond at the release').toBeGreaterThan(0.4);

	const exit = frames
		.slice(open)
		.filter((f) => f.value.connected)
		.map((f) => ({ t: f.t, at: at(f) }));
	let held = 0;
	while (held + 1 < exit.length && exit[held + 1].at <= exit[0].at + 0.5) held++;
	expect(held, 'frames held at the release point').toBeLessThanOrEqual(2);
	for (let i = held + 1; i <= held + 2 && i < exit.length && exit[i].at < size - 1; i++) {
		const pace = (exit[i].at - exit[held].at) / (exit[i].t - exit[held].t);
		expect(pace, `pixels per millisecond ${i - held} frames into the exit`).toBeGreaterThanOrEqual(
			speed * 0.75
		);
	}
	expectHeading(
		exit.map((f) => f.at),
		1,
		0.5,
		'the exit'
	);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/dialog');
});

test.describe('sheets', () => {
	const axis = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] } as const;

	async function openSheet(page: Page, side: Side) {
		const dialog = await openDialog(page, capital(side), 'Navigation');
		await waitForStillPage(page);
		return { dialog, rest: await visibleBox(dialog) };
	}

	/**
	 * A point on the sheet away from its controls and text: the grab bar of a top or bottom
	 * sheet, the empty space under the links of a side sheet.
	 */
	async function grabPoint(dialog: Locator, side: Side, rest: Box): Promise<Point> {
		if (side === 'top' || side === 'bottom')
			return center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
		return { x: rest.x + rest.width / 2, y: rest.y + rest.height - 40 };
	}

	const offset = (box: Box, rest: Box) => ({ x: box.x - rest.x, y: box.y - rest.y });
	const along = (side: Side, box: Box, rest: Box) => {
		const [dx, dy] = axis[side];
		const o = offset(box, rest);
		return o.x * dx + o.y * dy;
	};
	const size = (side: Side, rest: Box) =>
		side === 'top' || side === 'bottom' ? rest.height : rest.width;
	const toward = (side: Side, p: Point, distance: number): Point => ({
		x: p.x + axis[side][0] * distance,
		y: p.y + axis[side][1] * distance
	});

	/** How far a drag from `start` can go toward the edge and stay in the viewport. */
	async function room(page: Page, side: Side, start: Point) {
		const vp = await viewport(page);
		return (
			{ top: start.y, right: vp.width - start.x, bottom: vp.height - start.y, left: start.x }[
				side
			] - 2
		);
	}

	for (const side of ['top', 'right', 'bottom', 'left'] as const) {
		test(
			`the ${side} sheet lies along its edge, and has a grab bar only on top and bottom`,
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openSheet(page, side);
				await expectStill(dialog);
				const vp = await viewport(page);
				const sheet = await pixels(page, '--palta-measure-sheet');
				if (side === 'top' || side === 'bottom') {
					expect(rest.x).toBeCloseTo(0, 0);
					expect(rest.width).toBeCloseTo(vp.width, 0);
					if (side === 'top') expect(rest.y).toBeCloseTo(0, 0);
					else expect(rest.y + rest.height).toBeCloseTo(vp.height, 0);
				} else {
					expect(rest.y).toBeCloseTo(0, 0);
					expect(rest.height).toBeCloseTo(vp.height, 0);
					expect(rest.width).toBeCloseTo(Math.min(sheet, vp.width), 0);
					if (side === 'left') expect(rest.x).toBeCloseTo(0, 0);
					else expect(rest.x + rest.width).toBeCloseTo(vp.width, 0);
				}

				const radii = await dialog.evaluate((el) => {
					const s = getComputedStyle(el);
					return {
						topLeft: parseFloat(s.borderTopLeftRadius),
						topRight: parseFloat(s.borderTopRightRadius),
						bottomLeft: parseFloat(s.borderBottomLeftRadius),
						bottomRight: parseFloat(s.borderBottomRightRadius)
					};
				});
				const handle = dialog.locator('[data-slot="dialog-handle"]');
				if (side === 'top' || side === 'bottom') {
					const inner = side === 'top' ? ['bottomLeft', 'bottomRight'] : ['topLeft', 'topRight'];
					for (const [corner, radius] of Object.entries(radii)) {
						if (inner.includes(corner)) expect(radius, corner).toBeGreaterThan(0);
						else expect(radius, corner).toBe(0);
					}
					await expect(handle).toBeVisible();
					await expect(handle).toHaveAttribute('aria-hidden', 'true');
					const bar = await visibleBox(handle);
					const gap = await pixels(page, '--palta-space-2');
					expect(Math.abs(bar.x + bar.width / 2 - (rest.x + rest.width / 2))).toBeLessThanOrEqual(
						1
					);
					expect(bar.width).toBeCloseTo(await pixels(page, '--palta-space-8'), 0);
					if (side === 'bottom') expect(bar.y - rest.y).toBeCloseTo(gap, 0);
					else expect(rest.y + rest.height - (bar.y + bar.height)).toBeCloseTo(gap, 0);
				} else {
					expect(Object.values(radii)).toEqual([0, 0, 0, 0]);
					await expect(handle).toBeHidden();
				}

				await page.keyboard.press('Escape');
				await expect(dialog).toHaveCount(0);
				await expect(button(page, capital(side))).toBeFocused();
			}
		);

		test(`a slow drag of the ${side} sheet past a quarter of it closes it and returns focus`, async ({
			page
		}) => {
			const { dialog, rest } = await openSheet(page, side);
			const start = await grabPoint(dialog, side, rest);
			const distance = Math.min(size(side, rest) / 4 + 60, await room(page, side, start));
			expect(distance, 'the drag can pass a quarter of the sheet').toBeGreaterThan(
				size(side, rest) / 4 + 10
			);
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward(side, start, distance), 30));
			const moved = along(side, await visibleBox(dialog), rest);
			expect(moved, 'the sheet follows the pointer').toBeGreaterThan(distance - 16);
			expect(moved).toBeLessThanOrEqual(distance + 1);
			await page.mouse.up();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, capital(side))).toBeFocused();
		});
	}

	for (const side of ['right', 'bottom'] as const) {
		test(
			`a short slow drag of the ${side} sheet springs back without a jump`,
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openSheet(page, side);
				const start = await grabPoint(dialog, side, rest);
				const distance = Math.round(size(side, rest) / 8) + 10;
				await page.mouse.move(start.x, start.y);
				await page.mouse.down();
				const steps = line(start, toward(side, start, distance), 20);
				let previous = 0;
				for (const p of steps) {
					await mouseThrough(page, [p]);
					const moved = along(side, await visibleBox(dialog), rest);
					const pointer = Math.abs(p.x - start.x) + Math.abs(p.y - start.y);
					expect(moved, 'never ahead of the pointer').toBeLessThanOrEqual(pointer + 1);
					expect(moved - previous, 'no jump while dragging').toBeLessThanOrEqual(
						distance / steps.length + 16
					);
					previous = moved;
				}
				expect(previous, 'the sheet follows the pointer').toBeGreaterThan(distance - 16);

				const path = track(dialog, 40);
				await page.mouse.up();
				const offsets = (await path).map((box) => (box ? along(side, box, rest) : NaN));
				for (let i = 1; i < offsets.length; i++)
					expect(
						Math.abs(offsets[i] - offsets[i - 1]),
						`frame ${i} after release: ${offsets.join(', ')}`
					).toBeLessThan(previous * 0.6);
				for (const [i, moved] of offsets.entries())
					expect(moved, `frame ${i} after release does not pass rest`).toBeGreaterThanOrEqual(-0.5);
				await backAtRest(dialog, rest);
				await expect(dialog).toHaveAttribute('data-state', 'open');
			}
		);
	}

	test(
		'each sheet slides in from its edge, and out through it',
		{ tag: '@motion' },
		async ({ page }) => {
			// The timing the `duration` and `easing` props set. Headless WebKit can draw no frames for a
			// few hundred milliseconds after a click, longer than a sheet takes by default.
			await page.addStyleTag({
				content:
					'.palta-dialog-content[data-side] { --palta-dialog-duration: 600ms; --palta-dialog-easing: linear; }'
			});
			for (const side of ['top', 'right', 'bottom', 'left'] as const) {
				await button(page, capital(side)).focus();
				const opening = (await film(page, 'Navigation', [{ press: capital(side) }])).looks.filter(
					(look) => look.shown
				);
				const rest = opening.at(-1)!.box;
				const full = size(side, rest);
				const vertical = side === 'top' || side === 'bottom';
				const offsets = opening.map((look) => along(side, look.box, rest));
				expect(offsets[0], `${side}: the first frame is near the edge`).toBeGreaterThan(full * 0.6);
				expectHeading(offsets, -1, 0.5, `${side} opening`);
				expect(
					offsets.filter((o) => o > 1 && o < full - 1).length,
					`${side}: frames between`
				).toBeGreaterThan(2);
				for (const look of opening)
					expect(vertical ? look.box.x : look.box.y, `${side}: across the axis`).toBeCloseTo(
						vertical ? rest.x : rest.y,
						0
					);

				const closing = (await film(page, 'Navigation', [{ press: 'Close' }])).looks.filter(
					(look) => look.shown
				);
				const out = closing.map((look) => along(side, look.box, rest));
				expectHeading(out, 1, 0.5, `${side} closing`);
				expect(Math.max(...out), `${side}: it leaves at the edge`).toBeGreaterThan(full * 0.9);
				await expect(page.getByRole('dialog')).toHaveCount(0);
				await expect(button(page, capital(side))).toBeFocused();
			}
		}
	);

	test('a press on the backdrop beside the right sheet closes it and returns focus', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		await page.mouse.click(rest.x / 2, rest.y + rest.height / 2);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Right')).toBeFocused();
	});

	test(
		'a fast swipe closes the right sheet going on at the release speed, with no slowdown first',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			// A slow exit shows a slowdown that a quick one hides.
			await retime(dialog, 600);
			const start = await grabPoint(dialog, 'right', rest);
			const frames = await record(
				dialog,
				spot,
				() => new Drag(dialog).run(start, line(start, toward('right', start, 168), 7)),
				900
			);
			expectThrown(frames, (s) => s.x - rest.x, rest.width);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test(
		'a slow swipe of the right sheet past a quarter, held before the release, closes it from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			const { dialog, rest } = await openSheet(page, 'right');
			// Long enough to see frames between the release and the edge on a loaded machine.
			await retime(dialog, 600);
			const start = await grabPoint(dialog, 'right', rest);
			const points = line(start, toward('right', start, rest.width / 4 + 40), 30);
			const frames = await record(
				dialog,
				spot,
				() => new Drag(dialog).run(start, points, { rest: 150 }),
				600
			);
			const open = frames.findLastIndex((f) => f.value.state === 'open');
			const released = frames[open].value.x - rest.x;
			expect(released, 'released past a quarter').toBeGreaterThan(rest.width / 4);
			const exit = frames
				.slice(open)
				.filter((f) => f.value.connected)
				.map((f) => f.value.x - rest.x);
			expectHeading(exit, 1, 0.5, 'the exit');
			expect(
				exit.filter((o) => o > released + 1 && o < rest.width - 1).length,
				'frames between the release and the edge'
			).toBeGreaterThan(1);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test('a quick flick of the right sheet toward its edge closes it', async ({ page }) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const start = await grabPoint(dialog, 'right', rest);
		await paceTimeStamps(page, 16);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, toward('right', start, rest.width / 8 + 12), 3), 0);
		await page.mouse.up();
		await expect(dialog).toHaveCount(0);
	});

	test('dragged away from its edge, the right sheet gives a few pixels at most', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const start = await grabPoint(dialog, 'right', rest);
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: start.x - 150, y: start.y }, 20));
		const box = await visibleBox(dialog);
		expect(box.x).toBeGreaterThanOrEqual(rest.x - 12);
		expect(box.x).toBeLessThanOrEqual(rest.x + 0.5);
		await page.mouse.up();
		await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test('a drag that starts on a link, on text, or across the axis leaves the sheet in place', async ({
		page
	}) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const link = center(await visibleBox(dialog.getByRole('link', { name: 'Snapshots' })));
		const title = await visibleBox(dialog.getByRole('heading', { name: 'Navigation' }));
		const empty = await grabPoint(dialog, 'right', rest);
		const cases: [string, Point, Point][] = [
			['link', link, { x: link.x + 150, y: link.y }],
			[
				'text',
				{ x: title.x + 3, y: title.y + title.height / 2 },
				{ x: title.x + 153, y: title.y + 30 }
			],
			['across', empty, { x: empty.x + 10, y: empty.y - 200 }]
		];
		for (const [what, from, to] of cases) {
			await page.mouse.move(from.x, from.y);
			await page.mouse.down();
			await mouseThrough(page, line(from, to, 20));
			expect((await visibleBox(dialog)).x, what).toBeCloseTo(rest.x, 0);
			await page.mouse.up();
			await expect(dialog, what).toHaveAttribute('data-state', 'open');
			expect((await visibleBox(dialog)).x, what).toBeCloseTo(rest.x, 0);
			if (what === 'text')
				expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toContain('Navi');
		}
	});

	test(
		'under reduced motion a drag still moves the sheet, and the release ends at once',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const { dialog, rest } = await openSheet(page, 'right');
			const start = await grabPoint(dialog, 'right', rest);
			const vp = await viewport(page);

			// A short drag goes back in one step.
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward('right', start, 50), 15));
			const dragged = (await visibleBox(dialog)).x;
			expect(dragged - rest.x, 'the sheet follows the pointer').toBeGreaterThan(50 - 16);
			let path = track(dialog, 12);
			await page.mouse.up();
			for (const box of await path)
				expect([dragged, rest.x].some((x) => Math.abs((box?.x ?? NaN) - x) < 0.5)).toBe(true);
			expect((await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);

			// A long one closes it in one step.
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await mouseThrough(page, line(start, toward('right', start, 160), 30));
			const far = (await visibleBox(dialog)).x;
			path = track(dialog, 12);
			await page.mouse.up();
			for (const box of await path)
				if (box && Math.abs(box.x - far) >= 0.5)
					expect(box.x, 'no frame between the drag and the edge').toBeGreaterThanOrEqual(
						vp.width - 0.5
					);
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Right')).toBeFocused();
		}
	);

	test.describe('on a touch screen', { tag: '@touch' }, () => {
		async function openDetails(page: Page) {
			await button(page, 'Deploy details').tap();
			const dialog = page.getByRole('dialog', { name: 'Deploy 4.18.2' });
			await expect(dialog).toBeVisible();
			await waitForStillPage(page);
			return { dialog, rest: await visibleBox(dialog) };
		}

		/** The file list's scroll container in the bottom sheet. */
		async function fileList(dialog: Locator) {
			const list = dialog.getByRole('tabpanel', { name: 'Files' });
			await expect(list).toBeVisible();
			const index = await list.evaluate((el) => {
				const all = [el, ...el.querySelectorAll('*')];
				return all.findIndex((n) => n.scrollHeight > n.clientHeight + 20);
			});
			expect(index, 'the file list is long enough to scroll').toBeGreaterThanOrEqual(0);
			return index === 0 ? list : list.locator('*').nth(index - 1);
		}

		test('a swipe down on the grab bar past a quarter closes the sheet', async ({ page }) => {
			const { dialog, rest } = await openDetails(page);
			const finger = await Finger.on(page);
			const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
			const end = { x: start.x, y: start.y + rest.height / 4 + 60 };
			await finger.down(start);
			await finger.through(line(start, end, 30));
			expect((await visibleBox(dialog)).y - rest.y, 'the sheet follows the finger').toBeGreaterThan(
				end.y - start.y - 16
			);
			await finger.up();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Deploy details')).toBeFocused();
		});

		test(
			'a fast swipe down closes the sheet going on at the release speed, with no slowdown first',
			{ tag: '@motion' },
			async ({ page }) => {
				const { dialog, rest } = await openDetails(page);
				await retime(dialog, 600);
				const finger = await Finger.on(page);
				const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
				const frames = await record(
					dialog,
					spot,
					async () => {
						await finger.down(start);
						await finger.through(line(start, { x: start.x, y: start.y + 288 }, 8));
						await finger.up();
					},
					900
				);
				expectThrown(frames, (s) => s.y - rest.y, rest.height);
				await expect(dialog).toHaveCount(0);
			}
		);

		test('a short swipe springs back and the sheet stays open', async ({ page }) => {
			const { dialog, rest } = await openDetails(page);
			const finger = await Finger.on(page);
			const start = center(await visibleBox(dialog.locator('[data-slot="dialog-handle"]')));
			await finger.drag(start, { x: start.x, y: start.y + 50 }, { steps: 25 });
			await backAtRest(dialog, rest);
			await expect(dialog).toHaveAttribute('data-state', 'open');
		});

		test('a swipe right on the right sheet closes it', async ({ page }) => {
			await button(page, 'Right').tap();
			const dialog = page.getByRole('dialog', { name: 'Navigation' });
			await expect(dialog).toBeVisible();
			await waitForStillPage(page);
			const rest = await visibleBox(dialog);
			const start = { x: rest.x + rest.width / 2, y: rest.y + rest.height - 40 };
			const finger = await Finger.on(page);
			const vp = await viewport(page);
			await finger.drag(
				start,
				{ x: Math.min(start.x + rest.width / 4 + 60, vp.width - 2), y: start.y },
				{ steps: 30 }
			);
			await expect(dialog).toHaveCount(0);
		});

		test('a swipe inside the file list scrolls the list and leaves the sheet in place', async ({
			page
		}) => {
			const { dialog, rest } = await openDetails(page);
			const list = await fileList(dialog);
			const box = await visibleBox(list);
			const finger = await Finger.on(page);
			const mid = center(box);

			await finger.drag({ x: mid.x, y: mid.y + 80 }, { x: mid.x, y: mid.y - 80 }, { steps: 20 });
			await expect.poll(() => scrollTop(list)).toBeGreaterThan(40);
			const scrolled = await scrollTop(list);
			await backAtRest(dialog, rest);

			// Down while the list is not at its top scrolls the list back, not the sheet.
			await finger.down({ x: mid.x, y: mid.y - 40 });
			await finger.through(line({ x: mid.x, y: mid.y - 40 }, { x: mid.x, y: mid.y }, 10));
			expect((await visibleBox(dialog)).y).toBeCloseTo(rest.y, 0);
			await finger.up();
			await expect.poll(() => scrollTop(list)).toBeLessThan(scrolled);
			await backAtRest(dialog, rest);
			await expect(dialog).toHaveAttribute('data-state', 'open');
		});

		test('with the list at its top, a swipe down inside it moves and closes the sheet', async ({
			page
		}) => {
			const { dialog, rest } = await openDetails(page);
			const list = await fileList(dialog);
			expect(await scrollTop(list)).toBe(0);
			const box = await visibleBox(list);
			const start = { x: box.x + box.width / 2, y: box.y + 20 };
			const finger = await Finger.on(page);
			await finger.down(start);
			await finger.through(line(start, { x: start.x, y: start.y + rest.height / 4 + 60 }, 30));
			expect((await visibleBox(dialog)).y - rest.y).toBeGreaterThan(rest.height / 4);
			await finger.up();
			await expect(dialog).toHaveCount(0);
		});
	});
});
