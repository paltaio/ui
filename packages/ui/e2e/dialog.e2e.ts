import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pageRunning, waitForStillPage } from './animation.js';
import { scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, line, visibleBox, type Box, type Point } from './geometry.js';
import { expectInViewport, expectStill, inset, track, viewport, type Side } from './overlay.js';
import { Finger, mouseThrough } from './pointer.js';
import { pixels } from './tokens.js';

/** Page buttons are found while a dialog makes the page inert. */
const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

const capital = (side: Side) => side[0].toUpperCase() + side.slice(1);

async function openDialog(page: Page, trigger: string, name = trigger) {
	await button(page, trigger).click();
	const dialog = page.getByRole('dialog', { name });
	await expect(dialog).toBeVisible();
	return dialog;
}

/** What the page's focus is on: nothing, an element inside an open dialog, or a page element. */
const focusPlace = (page: Page) =>
	page.evaluate(() => {
		const active = document.activeElement;
		if (!active || active === document.body || active === document.documentElement) return 'none';
		if (active.closest('dialog[open]')) return 'dialog';
		return `page: ${active.outerHTML.slice(0, 80)}`;
	});

/** The alpha the backdrop is drawn with: its color's alpha times its opacity. */
const backdropAlpha = (dialog: Locator) =>
	dialog.evaluate((el) => {
		const style = getComputedStyle(el, '::backdrop');
		const color = style.backgroundColor;
		let alpha = 1;
		const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
		const rgba = color.match(/^rgba\(([^)]+)\)$/);
		if (color === 'transparent') alpha = 0;
		else if (slash) alpha = parseFloat(slash[1]) / (slash[2] ? 100 : 1);
		else if (rgba) alpha = parseFloat(rgba[1].split(',')[3]);
		return alpha * Number(style.opacity);
	});

/** The sheet comes back to where it rested; a spring can take a few frames. */
async function backAtRest(dialog: Locator, rest: Box) {
	await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
	await expect.poll(async () => (await visibleBox(dialog)).y).toBeCloseTo(rest.y, 0);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/dialog');
});

test.describe('dialog', () => {
	test('a click opens it with focus on the first field, and the trigger points at it', async ({
		page
	}) => {
		const trigger = button(page, 'Group settings');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');

		const dialog = await openDialog(page, 'Group settings');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute('aria-controls', (await dialog.getAttribute('id')) ?? '');
		await expect(dialog).toHaveAccessibleDescription('Applies to the 6 hosts in the group.');
		await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
	});

	for (const key of ['Enter', ' ']) {
		test(`${key === ' ' ? 'Space' : key} on the trigger opens it`, async ({ page }) => {
			const trigger = button(page, 'Group settings');
			await trigger.focus();
			await page.keyboard.press(key);
			const dialog = page.getByRole('dialog', { name: 'Group settings' });
			await expect(dialog).toBeVisible();
			await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
		});
	}

	test('Escape closes it, takes it out of the page, and returns focus to the trigger', async ({
		page
	}) => {
		const trigger = button(page, 'Group settings');
		const dialog = await openDialog(page, 'Group settings');
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(page.locator('dialog')).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	for (const name of ['Cancel', 'Close']) {
		test(`the ${name} button closes it and returns focus to the trigger`, async ({ page }) => {
			const dialog = await openDialog(page, 'Group settings');
			await dialog.getByRole('button', { name, exact: true }).click();
			await expect(dialog).toHaveCount(0);
			await expect(button(page, 'Group settings')).toBeFocused();
		});
	}

	test('a press on the backdrop closes it and returns focus to the trigger', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const box = await visibleBox(dialog);
		await page.mouse.click(box.x / 2, box.y + box.height / 2);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Group settings')).toBeFocused();
	});

	test('a press that starts inside and ends on the backdrop leaves it open', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const text = await visibleBox(dialog.getByText('Applies to the 6 hosts in the group.'));
		const start = { x: text.x + 4, y: text.y + text.height / 2 };
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: 10, y: 10 }, 8));
		await page.mouse.up();
		await frames(page, 3);
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test('Tab and Shift+Tab keep focus out of the page and come back to the dialog', async ({
		page
	}) => {
		const dialog = await openDialog(page, 'Group settings');
		const name = dialog.getByRole('textbox', { name: 'Name' });
		await expect(name).toBeFocused();
		for (const key of ['Tab', 'Shift+Tab']) {
			let returned = false;
			for (let i = 0; i < 8; i++) {
				await page.keyboard.press(key);
				expect(await focusPlace(page), `${key} ${i + 1}`).not.toMatch(/^page/);
				if (await name.evaluate((el) => el === document.activeElement)) returned = true;
			}
			expect(returned, `${key} comes back to the first field`).toBe(true);
		}
		await expect(dialog).toBeVisible();
	});

	test('the page behind does not scroll or move while it is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const scroller = inset(page);
		const trigger = button(page, 'Snapshot schedules');
		await trigger.scrollIntoViewIfNeeded();
		await page.mouse.move(700, 200);
		const top = await scrollTop(scroller);
		await page.mouse.wheel(0, 120);
		await expect.poll(() => scrollTop(scroller), 'the page scrolls while closed').not.toBe(top);

		await trigger.scrollIntoViewIfNeeded();
		const before = await visibleBox(trigger);
		const dialog = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const opened = await scrollTop(scroller);
		expect(await visibleBox(trigger), 'the page does not move on open').toEqual(before);

		const box = await visibleBox(dialog);
		for (const p of [{ x: box.x / 2, y: 200 }, center(box)]) {
			await page.mouse.move(p.x, p.y);
			await page.mouse.wheel(0, 300);
			await page.mouse.wheel(0, -100);
		}
		await frames(page, 30);
		expect(await scrollTop(scroller)).toBe(opened);
		expect(await visibleBox(trigger)).toEqual(before);
		await expect(dialog).toBeVisible();
	});

	test(
		'at rest it stays still, centered, at the dialog width',
		{ tag: '@motion' },
		async ({ page }) => {
			const dialog = await openDialog(page, 'Group settings');
			await waitForStillPage(page);
			await expectStill(dialog);
			const box = await visibleBox(dialog);
			const vp = await viewport(page);
			expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
			expect(box.width).toBeCloseTo(await pixels(page, '--palta-measure-dialog'), 0);
		}
	);

	test('content taller than the viewport scrolls inside a dialog that fits it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const dialog = await openDialog(page, 'Update policy');
		await waitForStillPage(page);
		const margin = await pixels(page, '--palta-space-8');
		await expectInViewport(page, await visibleBox(dialog), margin);
		await expectInViewport(
			page,
			await visibleBox(dialog.getByRole('heading', { name: 'Update policy' }))
		);
		await expectInViewport(page, await visibleBox(dialog.getByRole('button', { name: 'Done' })));

		const last = dialog.getByRole('heading', { name: 'Kernel updates' });
		await expect(last).not.toBeInViewport();
		const policy = await visibleBox(dialog.getByLabel('Policy'));
		await page.mouse.move(policy.x + policy.width / 2, policy.y + policy.height / 2);
		await expect(async () => {
			await page.mouse.wheel(0, 400);
			await expect(last).toBeInViewport({ timeout: 500 });
		}).toPass();
		await expect(dialog).toBeVisible();
	});

	test('a tooltip inside it renders inside the dialog, above the backdrop', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		await dialog.getByRole('button', { name: 'Close' }).hover();
		const tooltip = dialog.getByRole('tooltip');
		await expect(tooltip).toBeVisible();
		await expect(tooltip).toHaveText(/Close\s*Esc/);
	});

	test('under reduced motion it opens and closes at once, also with a duration', async ({
		page
	}) => {
		const dialog = page.getByRole('dialog', { name: '600 ms, linear' });
		await button(page, '600 ms, linear').click();
		await expect(dialog).toBeVisible();
		expect(await pageRunning(page), 'the dialog animates without reduced motion').toBeGreaterThan(
			0
		);
		await dialog.getByRole('button', { name: 'Close' }).click();
		await expect(dialog).toHaveCount(0);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await button(page, '600 ms, linear').click();
		await expect(dialog).toBeVisible();
		expect(await pageRunning(page)).toBe(0);
		expect(await dialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		await dialog.getByRole('button', { name: 'Close' }).click();
		expect(await pageRunning(page)).toBe(0);
		await expect(dialog).toHaveCount(0);
		await expect(button(page, '600 ms, linear')).toBeFocused();
	});

	test('a dialog opened by a click closes with one Escape, every time', async ({ page }) => {
		const dialog = page.getByRole('dialog', { name: '600 ms, linear' });
		for (let round = 1; round <= 3; round++) {
			await button(page, '600 ms, linear').click();
			await expect(dialog).toBeVisible();
			await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
			await expect(
				page.getByRole('tooltip'),
				`round ${round}: focus moved by the dialog after a click shows no tooltip`
			).toHaveCount(0);
			await page.keyboard.press('Escape');
			await expect(dialog, `round ${round}`).toHaveCount(0);
		}
	});
});

test.describe('nested dialogs', () => {
	async function openBoth(page: Page) {
		const outer = await openDialog(page, 'Snapshot schedules');
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await expect(inner.getByRole('textbox', { name: 'Name' })).toBeFocused();
		return { outer, inner };
	}

	test('Escape closes only the topmost, and focus goes back one step each time', async ({
		page
	}) => {
		const { outer, inner } = await openBoth(page);
		await page.keyboard.press('Escape');
		await expect(inner).toHaveCount(0);
		await expect(outer).toBeVisible();
		await expect(outer.getByRole('button', { name: 'Add schedule' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(outer).toHaveCount(0);
		await expect(button(page, 'Snapshot schedules')).toBeFocused();
	});

	test('a press on the backdrop closes only the topmost', async ({ page }) => {
		const { outer, inner } = await openBoth(page);
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(inner).toHaveCount(0);
		await expect(outer).toBeVisible();
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(outer).toHaveCount(0);
	});

	test('the nested dialog has a backdrop at 40% of the outer one', async ({ page }) => {
		const outer = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const outerAlpha = await backdropAlpha(outer);
		expect(outerAlpha).toBeGreaterThan(0);
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await waitForStillPage(page);
		expect(await backdropAlpha(inner)).toBeCloseTo(outerAlpha * 0.4, 2);
	});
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
				await backAtRest(dialog, rest);
				await expect(dialog).toHaveAttribute('data-state', 'open');
			}
		);
	}

	test('a quick flick of the right sheet toward its edge closes it', async ({ page }) => {
		const { dialog, rest } = await openSheet(page, 'right');
		const start = await grabPoint(dialog, 'right', rest);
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

	test('a centered dialog does not move with a drag', async ({ page }) => {
		const dialog = await openDialog(page, 'Group settings');
		await waitForStillPage(page);
		const rest = await visibleBox(dialog);
		const start = { x: rest.x + rest.width / 2, y: rest.y + rest.height - 6 };
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: start.x, y: start.y + 200 }, 20));
		expect(await visibleBox(dialog)).toEqual(rest);
		await page.mouse.up();
		await frames(page, 3);
		await expect(dialog).toHaveAttribute('data-state', 'open');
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
