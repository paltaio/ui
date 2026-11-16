import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, waitForAnimations, waitForStillPage } from './animation.js';
import { openForced } from './forced-colors.js';
import { example, open } from './gallery.js';
import { box, type Box } from './geometry.js';
import { between, click, record } from './motion.js';
import { bringNear, expectInViewport, viewport } from './overlay.js';

const panel = (page: Page, name = 'Choose a range') =>
	page.getByRole('dialog', { name, exact: true });
const day = (scope: Locator, date: string) =>
	scope.locator(`[data-slot="calendar-day"][data-day="${date}"]`);
const named = (scope: Locator, role: 'button' | 'combobox' | 'radio', name: string) =>
	scope.getByRole(role, { name, exact: true });

/** The trigger of a range example in the filter bar, by its title and aria-label. */
const rangeTrigger = (page: Page, title: string, name: string) =>
	named(example(page, title), 'combobox', name);

/** The time field labelled `name` in `scope`. */
const timeField = (scope: Locator, name: 'From' | 'To') =>
	scope.getByRole('group', { name, exact: true });

/**
 * Types `text` into a time field from its hour; the field moves focus through its segments. On the
 * page's `en` locale, `900a` is 09:00 and `530p` is 17:30.
 */
async function typeTime(field: Locator, text: string) {
	await field.locator('[data-segment="hour"]').click();
	await field.page().keyboard.type(text);
}

/** The row of UTC offset radios under the time field labelled `name`. */
const offsetsRow = (range: Locator, name: 'From' | 'To') =>
	range
		.locator('[data-slot="date-range-picker-time"]')
		.filter({ has: range.page().getByRole('group', { name, exact: true }) })
		.locator('[data-slot="date-range-picker-offsets"]');

interface RowStep {
	/** The row's height. */
	height: number;
	/** The room the row takes in the column: its height and its bottom margin. */
	extent: number;
	/** Apply's top, from the row's top. */
	apply: number;
	/** The column's width less the radio group's, null while the row has no radios. */
	widthOff: number | null;
}

/**
 * Waits for the row's height transition, pauses every animation in the row, and reads the row's
 * height, Apply's place and the radios' width at 48 even steps of their own timeline, up to just
 * before the end. The animations stay paused, so the close's end, which removes the old radios,
 * has not come.
 */
async function stepRow(row: Locator, apply: Locator): Promise<RowStep[]> {
	await expect
		.poll(
			() =>
				row.evaluate((el) =>
					el
						.getAnimations()
						.some(
							(a) => a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows'
						)
				),
			{ message: 'the row has a grid-template-rows transition' }
		)
		.toBe(true);
	return row.evaluate(
		(el, button) => {
			const all = el.getAnimations({ subtree: true });
			for (const animation of all) animation.pause();
			const column = el.closest('[data-slot="date-range-picker-time"]')!;
			const radios = el.querySelector('[role="radiogroup"]');
			return Array.from({ length: 48 }, (_, i) => {
				for (const animation of all) {
					animation.currentTime = (Number(animation.effect?.getComputedTiming().duration) * i) / 48;
				}
				const r = el.getBoundingClientRect();
				return {
					height: r.height,
					extent: r.height + parseFloat(getComputedStyle(el).marginBlockEnd),
					apply: (button as Element).getBoundingClientRect().top - r.top,
					widthOff: radios
						? column.getBoundingClientRect().width - radios.getBoundingClientRect().width
						: null
				};
			});
		},
		await apply.elementHandle()
	);
}

/**
 * Pauses the row's animations and steps them through 0, a quarter, a half, three quarters and the
 * end of their own timeline, two frames apart so the panel can take its body's size and place; a
 * row with no animation is read once. The panel's own animations run. Returns, at each step:
 * - `room`: the room under Apply to the panel's edge less the body's bottom padding, 0 while the
 *   panel holds its body, under 0 while it cuts Apply off, over 0 while it leaves a strip under it;
 * - `inside`: how far the panel's bottom is above the viewport's bottom less 8px.
 */
async function stepWithPanel(row: Locator, range: Locator) {
	return row.evaluate(
		async (el, panel) => {
			const all = el.getAnimations({ subtree: true });
			for (const animation of all) animation.pause();
			const body = panel!.querySelector('[data-slot="date-picker-body"]')!;
			const apply = [...panel!.querySelectorAll('button')].find(
				(button) => button.textContent?.trim() === 'Apply'
			)!;
			const padding = parseFloat(getComputedStyle(body).paddingBottom);
			const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
			const steps: { room: number; inside: number }[] = [];
			// A row that snaps has no motion to step: one step, at its end.
			const last = all.length > 0 ? 4 : 0;
			for (let i = 0; i <= last; i++) {
				for (const animation of all) {
					animation.currentTime = (Number(animation.effect?.getComputedTiming().duration) * i) / 4;
				}
				await frame();
				await frame();
				const p = panel!.getBoundingClientRect();
				const a = apply.getBoundingClientRect();
				steps.push({ room: p.bottom - a.bottom - padding, inside: innerHeight - 8 - p.bottom });
			}
			return steps;
		},
		await range.elementHandle()
	);
}

/** Finishes every animation in the row. */
const finishRow = (row: Locator) =>
	row.evaluate((el) => {
		for (const animation of el.getAnimations({ subtree: true })) animation.finish();
	});

/**
 * Fails unless each step moves the row toward its end by less than a quarter of its full height,
 * Apply keeps its place under the row, and several steps fall between closed and open.
 */
function expectSmooth(steps: RowStep[], direction: 1 | -1) {
	const heights = steps.map((step) => step.height);
	const full = Math.max(...heights);
	steps.forEach((step, i) => {
		expect(
			Math.abs(step.apply - step.extent - (steps[0].apply - steps[0].extent)),
			`step ${i}: Apply moves with the row`
		).toBeLessThanOrEqual(0.5);
		if (i === 0) return;
		const move = (step.height - steps[i - 1].height) * direction;
		expect(move, `step ${i} turns back`).toBeGreaterThanOrEqual(-0.5);
		expect(move, `step ${i} jumps`).toBeLessThan(full / 4);
	});
	expect(
		heights.filter((height) => height > 1 && height < full - 1).length,
		'steps between closed and open'
	).toBeGreaterThan(5);
}

/** The row's animations that take time. */
const rowMotion = (row: Locator) =>
	row.evaluate(
		(el) =>
			el
				.getAnimations({ subtree: true })
				.filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).length
	);

/** Opens a range picker and shows its custom section. */
async function openCustom(page: Page, trigger: Locator) {
	await trigger.click();
	const range = panel(page);
	await expect(range).toBeVisible();
	await named(range, 'button', 'Custom').click();
	await expect(named(range, 'button', 'Custom')).toHaveAttribute('aria-pressed', 'true');
	return range;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/date-picker');
});

test.describe('in New York', () => {
	test.use({ timezoneId: 'America/New_York' });

	test('in a dialog, a clicked day closes only the panel, and focus returns to the trigger in the dialog', async ({
		page
	}) => {
		await named(example(page, 'In a dialog'), 'button', 'Pause alerts').click();
		const dialog = page.getByRole('dialog', { name: 'Pause alerts', exact: true });
		await expect(dialog).toBeVisible();
		const trigger = named(dialog, 'combobox', 'Resume on');
		await trigger.click();
		const dates = panel(page, 'Choose a date');
		await expect(dates).toBeVisible();
		await day(dates, '2026-11-20').click();
		await expect(dates).toBeHidden();
		await expect(dialog).toBeVisible();
		await expect(trigger).toBeFocused();
	});

	test('in hour steps on a fall-back day, the repeated hour is two options told apart by offset, and the later one applies', async ({
		page
	}) => {
		const trigger = rangeTrigger(page, 'Range in UTC hours', 'Period');
		const range = await openCustom(page, trigger);
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();

		await named(range, 'combobox', 'From').click();
		const fromList = page.getByRole('listbox', { name: 'From', exact: true });
		await expect(fromList.getByRole('option')).toHaveCount(25);
		await expect(fromList.getByRole('option', { name: '1:00 AM GMT-4', exact: true })).toHaveCount(
			1
		);
		await fromList.getByRole('option', { name: '1:00 AM GMT-5', exact: true }).click();
		await expect(fromList).toBeHidden();

		await named(range, 'combobox', 'To').click();
		const toList = page.getByRole('listbox', { name: 'To', exact: true });
		await toList.getByRole('option', { name: '1:00 AM GMT-5', exact: true }).click();
		await expect(toList).toBeHidden();

		await named(range, 'button', 'Apply').click();
		await expect(range).toBeHidden();
		await expect(example(page, 'Range in UTC hours').locator('output')).toContainText(
			'"start":"2026-11-01T06:00:00.000Z"'
		);
	});

	test('in minute steps, a repeated time offers its two offsets, the checked one applies, and opening again keeps it', async ({
		page
	}) => {
		const minutes = example(page, 'Range in minutes');
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		const range = await openCustom(page, trigger);
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();
		await typeTime(timeField(range, 'From'), '0130a');

		const offsets = range.getByRole('radiogroup', { name: 'UTC offset', exact: true });
		await expect(offsets.getByRole('radio')).toHaveCount(2);
		await named(offsets, 'radio', 'GMT-5').click();
		await named(range, 'button', 'Apply').click();
		await expect(range).toBeHidden();
		await expect(minutes.locator('output')).toContainText('"start":"2026-11-01T06:30:00.000Z"');

		await trigger.click();
		await expect(range).toBeVisible();
		const from = timeField(range, 'From');
		await expect(from).toHaveText(/^\s*01:30\sAM\s*$/);
		await expect(named(offsets, 'radio', 'GMT-5')).toBeChecked();
	});

	test.describe('with the offsets row and the error line at 10s', () => {
		test.beforeEach(async ({ page }) => {
			await page.addStyleTag({
				content:
					'[data-slot="date-range-picker-offsets"], [data-slot="field-error-row"] { --palta-duration-quick: 10s; }'
			});
		});

		test.describe('at 1280 by 800', () => {
			test.use({ viewport: { width: 1280, height: 800 } });

			test('over its trigger, the panel keeps its bottom 8px inside the viewport while the offsets row opens', async ({
				page
			}) => {
				const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
				const range = await openCustom(page, trigger);
				await day(range, '2026-11-01').click();
				await day(range, '2026-11-01').click();
				const [p, t] = [await still(range), await box(trigger)];
				// Precondition: the range fits on neither side, so the panel sits over its trigger.
				expect(p.y < t.y + t.height && p.y + p.height > t.y, 'the panel over its trigger').toBe(
					true
				);
				const offsets = offsetsRow(range, 'From');
				await typeTime(timeField(range, 'From'), '0130a');
				await expect(offsets).toHaveAttribute('data-state', 'open');
				for (const [i, { inside }] of (await stepWithPanel(offsets, range)).entries()) {
					expect(
						inside,
						`step ${i}: the panel's bottom inside the viewport`
					).toBeGreaterThanOrEqual(-0.5);
				}
			});
		});

		test('typing a repeated time opens the offsets row over its own timeline, and Apply moves with it', async ({
			page
		}) => {
			const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
			await day(range, '2026-11-01').click();
			await day(range, '2026-11-01').click();
			const row = offsetsRow(range, 'From');
			expect((await box(row)).height, 'closed').toBeLessThan(0.5);

			await typeTime(timeField(range, 'From'), '0130a');
			await expect(row).toHaveAttribute('data-state', 'open');
			const steps = await stepRow(row, named(range, 'button', 'Apply'));
			expect(steps[0].height, 'the first step').toBeLessThan(0.5);
			expectSmooth(steps, 1);
			await finishRow(row);
			expect((await box(row)).height, 'open').toBeGreaterThan(20);
		});

		test('leaving a repeated time closes the offsets row over the old radios, out of the tab order and the accessibility tree, until the close ends', async ({
			page
		}) => {
			const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
			await day(range, '2026-11-01').click();
			await day(range, '2026-11-01').click();
			const row = offsetsRow(range, 'From');
			await typeTime(timeField(range, 'From'), '0130a');
			await expect(row).toHaveAttribute('data-state', 'open');
			await expect(row.getByRole('radio')).toHaveCount(2);
			await finishRow(row);
			const full = (await box(row)).height;

			// 02:00 happens once on 2026-11-01.
			await typeTime(timeField(range, 'From'), '0200a');
			await expect(row).toHaveAttribute('data-state', 'closed');
			const steps = await stepRow(row, named(range, 'button', 'Apply'));
			expect(Math.abs(steps[0].height - full), 'the first step').toBeLessThan(0.5);
			expectSmooth(steps, -1);

			const copy = await row.evaluate((el) => {
				for (const animation of el.getAnimations({ subtree: true })) {
					animation.currentTime = Number(animation.effect?.getComputedTiming().duration) / 4;
				}
				const rowBox = el.getBoundingClientRect();
				const radios = [...el.querySelectorAll<HTMLElement>('input[type="radio"]')];
				return {
					radios: radios.length,
					shown: radios.every(
						(radio) =>
							radio.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
							radio.getBoundingClientRect().top < rowBox.bottom
					),
					focusable: radios.some((radio) => {
						radio.focus();
						return document.activeElement === radio;
					})
				};
			});
			expect(copy, 'the old radios a quarter into the close').toEqual({
				radios: 2,
				shown: true,
				focusable: false
			});
			await expect(row.getByRole('radio'), 'radios in the accessibility tree').toHaveCount(0);

			await finishRow(row);
			expect((await box(row)).height, 'closed').toBeLessThan(0.5);
			await expect(
				row.locator('input[type="radio"]'),
				'the old radios after the close'
			).toHaveCount(0);
		});

		test('through the close, the old radios keep the width of their column', async ({ page }) => {
			const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
			await day(range, '2026-11-01').click();
			await day(range, '2026-11-01').click();
			const row = offsetsRow(range, 'From');
			await typeTime(timeField(range, 'From'), '0130a');
			await expect(row).toHaveAttribute('data-state', 'open');
			await finishRow(row);

			// 02:00 happens once on 2026-11-01.
			await typeTime(timeField(range, 'From'), '0200a');
			await expect(row).toHaveAttribute('data-state', 'closed');
			const steps = await stepRow(row, named(range, 'button', 'Apply'));
			expect(
				steps.filter((step) => step.widthOff === null || Math.abs(step.widthOff) > 0.5),
				'steps with the old radios narrower or wider than their column, or gone'
			).toEqual([]);
		});

		test("Apply stays inside the panel's padding while the offsets row opens and closes and an error line opens", async ({
			page
		}) => {
			const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
			await day(range, '2026-11-01').click();
			await day(range, '2026-11-01').click();
			const offsets = offsetsRow(range, 'From');
			const expectApplyInside = async (row: Locator, what: string) => {
				for (const [i, { room }] of (await stepWithPanel(row, range)).entries()) {
					expect(Math.abs(room), `${what}, step ${i}: Apply off its padding`).toBeLessThanOrEqual(
						0.5
					);
				}
				await finishRow(row);
			};

			await typeTime(timeField(range, 'From'), '0130a');
			await expect(offsets).toHaveAttribute('data-state', 'open');
			await expectApplyInside(offsets, 'the offsets opening');

			await typeTime(timeField(range, 'From'), '0200a');
			await expect(offsets).toHaveAttribute('data-state', 'closed');
			await expectApplyInside(offsets, 'the offsets closing');

			// To at 00:00, before From on the same day, shows "Ends before it starts".
			await typeTime(timeField(range, 'To'), '1200a');
			const error = range
				.locator('[data-slot="date-range-picker-time"]')
				.filter({ has: page.getByRole('group', { name: 'To', exact: true }) })
				.locator('[data-slot="field-error-row"]');
			await expect(error).toContainText('Ends before it starts');
			await expectApplyInside(error, 'the error line opening');
		});
	});

	test('the offsets row sets the radios 8px under their field, as wide as its column', async ({
		page
	}) => {
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();
		const row = offsetsRow(range, 'From');
		await typeTime(timeField(range, 'From'), '0130a');
		await expect(row).toHaveAttribute('data-state', 'open');
		await finishRow(row);
		await expect(row.getByRole('radiogroup', { name: 'UTC offset', exact: true })).toBeVisible();
		const column = range
			.locator('[data-slot="date-range-picker-time"]')
			.filter({ has: page.getByRole('group', { name: 'From', exact: true }) });
		// All three boxes in one read, so a scroll of the body cannot move one between reads.
		const [time, field, radios] = await column.evaluate((el) =>
			[
				el,
				el.querySelector('[data-slot="field"]'),
				el.querySelector('[data-slot="date-range-picker-offsets"] [role="radiogroup"]')
			].map((node) => {
				const { y, width, height } = node!.getBoundingClientRect();
				return { y, width, height };
			})
		);
		expect(radios.width, 'as wide as its column').toBeCloseTo(time.width, 0);
		expect(radios.y - (field.y + field.height), 'under the field').toBeCloseTo(8, 0);
	});

	test("in forced colors the offsets row keeps the radio track's outline", async ({ page }) => {
		await openForced(page, '/date-picker');
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();
		const row = offsetsRow(range, 'From');
		await typeTime(timeField(range, 'From'), '0130a');
		await expect(row).toHaveAttribute('data-state', 'open');
		await finishRow(row);
		// Whether the track's outline fits inside the row's clip on each side.
		const room = await row.evaluate((el) => {
			const track = el.querySelector('[role="radiogroup"]')!;
			const style = getComputedStyle(track);
			const out = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
			const t = track.getBoundingClientRect();
			const r = el.getBoundingClientRect();
			return {
				outline: style.outlineStyle,
				top: t.top - out - r.top >= -0.5,
				right: r.right - (t.right + out) >= -0.5,
				bottom: r.bottom - (t.bottom + out) >= -0.5,
				left: t.left - out - r.left >= -0.5
			};
		});
		expect(room).toEqual({ outline: 'solid', top: true, right: true, bottom: true, left: true });
	});

	test('opening the offset radios and an error line logs no error on the page', async ({
		page
	}) => {
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		// Errors count from the end of Custom's growth.
		await still(range);
		await frames(page, 2);
		const errors: string[] = [];
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(`console: ${message.text()}`);
		});
		await page.evaluate(() =>
			addEventListener('error', (event) => console.error(`window error: ${event.message}`))
		);
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();
		const from = timeField(range, 'From');
		await typeTime(from, '0130a');
		await expect(offsetsRow(range, 'From')).toHaveAttribute('data-state', 'open');
		// Backspace empties the one-digit hour, so From shows "Enter a time".
		await from.locator('[data-segment="hour"]').click();
		await page.keyboard.press('Backspace');
		await expect(range.getByText('Enter a time', { exact: true })).toBeVisible();
		await still(range);
		expect(errors).toEqual([]);
	});

	test('under reduced motion the offsets row opens at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		await day(range, '2026-11-01').click();
		await day(range, '2026-11-01').click();
		const row = offsetsRow(range, 'From');

		await typeTime(timeField(range, 'From'), '0130a');
		await expect(row).toHaveAttribute('data-state', 'open');
		expect(await rowMotion(row), 'motion as it opens').toBe(0);
	});
});

test.describe('at 1280 by 800', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	test('the custom range shows two months side by side with the presets at their start', async ({
		page
	}) => {
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		await waitForAnimations(range);
		const grids = range.getByRole('grid');
		await expect(grids).toHaveCount(2);
		const first = await box(grids.nth(0));
		const second = await box(grids.nth(1));
		expect(second.x, 'the second month after the first').toBeGreaterThanOrEqual(
			first.x + first.width - 0.5
		);
		const presets = await box(range.getByRole('group', { name: 'Presets', exact: true }));
		expect(presets.x + presets.width, 'the presets before the first month').toBeLessThanOrEqual(
			first.x + 0.5
		);
	});
});

/** The box of `el` once nothing on the page animates. */
async function still(el: Locator) {
	await frames(el.page(), 2);
	await waitForStillPage(el.page());
	return box(el);
}

interface Sizes {
	/** The panel with the presets alone. */
	presets: Box;
	/** The panel with Custom's range. */
	range: Box;
	/** The distance from the trigger to the panel. */
	gap: number;
}

/**
 * Opens the "Range in minutes" panel with room under the trigger, measures it with the presets
 * and after Custom, and closes it.
 */
async function measure(page: Page, trigger: Locator): Promise<Sizes> {
	await bringNear(page, trigger, 'top', 80);
	await trigger.click();
	const range = panel(page);
	await expect(range).toBeVisible();
	const presets = await still(range);
	const t = await box(trigger);
	await named(range, 'button', 'Custom').click();
	const full = await still(range);
	await close(page);
	return { presets, range: full, gap: presets.y - (t.y + t.height) };
}

/**
 * Scrolls the trigger to where the panel with the presets fits under it, the panel with the range
 * does not, and the range fits above it, each 8px inside the viewport. Returns the trigger's box.
 */
async function placeForFlip(page: Page, trigger: Locator, sizes: Sizes) {
	const presets = sizes.presets.height + sizes.gap + 8;
	const range = sizes.range.height + sizes.gap + 8;
	await bringNear(page, trigger, 'bottom', (presets + range) / 2);
	const t = await box(trigger);
	const below = (await viewport(page)).height - (t.y + t.height);
	expect(below, 'room under the trigger for the presets').toBeGreaterThanOrEqual(presets);
	expect(below, 'room under the trigger for the range').toBeLessThan(range);
	expect(t.y, 'room above the trigger for the range').toBeGreaterThanOrEqual(range);
	return t;
}

/** Opens the panel with its presets under the trigger and waits for it to rest. */
async function openBelow(page: Page, trigger: Locator, t: Box) {
	await trigger.click();
	const range = panel(page);
	await expect(range).toBeVisible();
	expect((await still(range)).y, 'the presets panel under the trigger').toBeGreaterThanOrEqual(
		t.y + t.height
	);
	return range;
}

async function close(page: Page) {
	await page.keyboard.press('Escape');
	await expect(panel(page)).toBeHidden();
}

test.describe('at 1280 by 900', () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	test('closed while Custom grows it, the panel grows the whole way after it opens again', async ({
		page
	}) => {
		// A growth of 4s: the first is closed part way, and the second, pressed 3s after the panel
		// opens again, must still run 2s in.
		await page.addStyleTag({ content: '[data-layout] { --palta-duration-panel: 4s; }' });
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		await trigger.click();
		const range = panel(page);
		await expect(range).toBeVisible();
		await named(range, 'button', 'Custom').click();
		await page.keyboard.press('Escape');
		await expect(range).toBeHidden();

		await trigger.click();
		await expect(range).toBeVisible();
		await pass(page, 3000);
		await named(range, 'button', 'Custom').click();
		await expect
			.poll(
				() =>
					range.evaluate((el) =>
						el
							.getAnimations()
							.some(
								(a) =>
									a instanceof CSSTransition &&
									(a.transitionProperty === 'width' || a.transitionProperty === 'height')
							)
					),
				{ message: 'the panel grows' }
			)
			.toBe(true);
		await range.evaluate((el) => {
			for (const a of el.getAnimations()) if (a instanceof CSSTransition) a.pause();
		});
		await pass(page, 2000);
		// The panel's width or height at the start, half way and the end of a size transition.
		const sizes = await range.evaluate((el) => {
			const size = el
				.getAnimations()
				.find(
					(a): a is CSSTransition =>
						a instanceof CSSTransition &&
						(a.transitionProperty === 'width' || a.transitionProperty === 'height')
				);
			if (!size) return null;
			const property = size.transitionProperty as 'width' | 'height';
			const duration = Number(size.effect?.getComputedTiming().duration);
			return [0, 0.5, 1].map((fraction) => {
				size.currentTime = duration * fraction;
				return el.getBoundingClientRect()[property];
			});
		});
		expect(sizes, 'the growth still runs 2s in').not.toBeNull();
		expect(sizes![1], 'half way, larger than at the start').toBeGreaterThan(sizes![0] + 1);
		expect(sizes![1], 'half way, smaller than at the end').toBeLessThan(sizes![2] - 1);
	});

	test(
		'Custom grows the panel through the sizes between, and no width part way under reduced motion',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
			const sizes = await measure(page, trigger);
			expect(sizes.range.width, 'the range wider than the presets').toBeGreaterThan(
				sizes.presets.width + 100
			);
			expect(sizes.range.height, 'the range taller than the presets').toBeGreaterThan(
				sizes.presets.height + 100
			);
			const grow = async () => {
				await trigger.click();
				const range = panel(page);
				await expect(range).toBeVisible();
				await still(range);
				const sampled = await record(
					range,
					(el) => {
						const r = el.getBoundingClientRect();
						return { width: r.width, height: r.height };
					},
					() => click(named(range, 'button', 'Custom')),
					600
				);
				return sampled.map((frame) => frame.value);
			};

			const growing = await grow();
			const widths = growing.map((size) => size.width);
			const heights = growing.map((size) => size.height);
			// Preconditions: the recording starts at the presets panel's size. In WebKit the panel's size
			// can differ by a few pixels between opens.
			const near = (value: number | undefined, to: number, what: string) =>
				expect(Math.abs((value ?? NaN) - to), `${what}: ${value} for ${to}`).toBeLessThanOrEqual(8);
			near(widths[0], sizes.presets.width, 'the width of the presets at the start');
			near(heights[0], sizes.presets.height, 'the height of the presets at the start');
			expect(
				between(widths, sizes.presets.width, sizes.range.width).length,
				'frames with the width part way'
			).toBeGreaterThan(2);
			expect(
				between(heights, sizes.presets.height, sizes.range.height).length,
				'frames with the height part way'
			).toBeGreaterThan(2);

			await close(page);
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const reduced = await grow();
			expect(
				between(
					reduced.map((size) => size.width),
					sizes.presets.width,
					sizes.range.width
				),
				'widths part way under reduced motion'
			).toEqual([]);
		}
	);

	test(
		'when Custom moves the panel above the trigger, it glides up to it, and jumps under reduced motion',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
			const t = await placeForFlip(page, trigger, await measure(page, trigger));

			// The glide, at 10s here, still runs when the test pauses it and steps it through its own
			// timeline, so no load on the machine changes the positions it reads.
			let range = await openBelow(page, trigger, t);
			const before = await box(range);
			const start = before.y + before.height;
			await range.evaluate((el) =>
				(el as HTMLElement).style.setProperty('--palta-duration-panel', '10s')
			);
			await named(range, 'button', 'Custom').click();
			await expect
				.poll(
					() =>
						range.evaluate((el) =>
							el
								.getAnimations()
								.some(
									(a) => a instanceof CSSAnimation && a.animationName.startsWith('palta-list-glide')
								)
						),
					{ message: 'the panel glides' }
				)
				.toBe(true);
			const bottoms = await range.evaluate((el) => {
				const all = el.getAnimations();
				const glide = all.find(
					(a) => a instanceof CSSAnimation && a.animationName.startsWith('palta-list-glide')
				)!;
				for (const animation of all) animation.pause();
				const duration = Number(glide.effect?.getComputedTiming().duration);
				return Array.from({ length: 49 }, (_, i) => {
					glide.currentTime = (duration * i) / 48;
					return el.getBoundingClientRect().bottom;
				});
			});
			// Precondition: the panel ends above the trigger.
			expect(bottoms.at(-1), 'the panel ends above the trigger').toBeLessThanOrEqual(t.y + 0.5);
			// The positions with the panel on its way up. Its bottom edge more than 4px above where it
			// started leaves out the start; more than the trigger's height under the trigger leaves out
			// the positions at or near its final place.
			expect(
				bottoms.filter((bottom) => bottom < start - 4 && bottom > t.y + 2 * t.height).length,
				'positions with the panel on its way up'
			).toBeGreaterThan(1);
			await range.evaluate((el) => {
				(el as HTMLElement).style.removeProperty('--palta-duration-panel');
				for (const animation of el.getAnimations()) animation.finish();
			});
			await close(page);

			await page.emulateMedia({ reducedMotion: 'reduce' });
			range = await openBelow(page, trigger, t);
			// The duration of each glide that starts, read as it starts.
			await range.evaluate((el) => {
				const glides: number[] = [];
				(window as Window & { glides?: number[] }).glides = glides;
				el.addEventListener('animationstart', (event) => {
					const { animationName } = event as AnimationEvent;
					if (!animationName.startsWith('palta-list-glide')) return;
					const animation = el
						.getAnimations()
						.find((a) => a instanceof CSSAnimation && a.animationName === animationName);
					glides.push(Number(animation?.effect?.getComputedTiming().duration ?? 0));
				});
			});
			await named(range, 'button', 'Custom').click();
			const shown = await still(range);
			// Precondition: the panel ends above the trigger.
			expect(shown.y + shown.height, 'the panel ends above the trigger').toBeLessThanOrEqual(
				t.y + 0.5
			);
			expect(
				await page.evaluate(() =>
					((window as Window & { glides?: number[] }).glides ?? []).filter((ms) => ms > 1)
				),
				'glides that take time under reduced motion'
			).toEqual([]);
		}
	);
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('the custom range shows one month under the presets, inside the viewport', async ({
		page
	}) => {
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		await trigger.tap();
		const range = panel(page);
		await expect(range).toBeVisible();
		await named(range, 'button', 'Custom').tap();
		await expect(named(range, 'button', 'Custom')).toHaveAttribute('aria-pressed', 'true');
		await waitForAnimations(range);
		const grids = range.getByRole('grid');
		await expect(grids).toHaveCount(1);
		const presets = await box(range.getByRole('group', { name: 'Presets', exact: true }));
		const grid = await box(grids);
		expect(presets.y + presets.height, 'the presets above the month').toBeLessThanOrEqual(
			grid.y + 0.5
		);
		await expectInViewport(page, await box(range), 8);
	});
});

test.describe('in Kolkata', () => {
	test.use({ timezoneId: 'Asia/Kolkata' });

	test('a custom range in minutes names the browser zone, and after Apply the trigger names the range', async ({
		page
	}) => {
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		const range = await openCustom(page, trigger);
		// The zone line names the zone the browser reports, which engines spell differently.
		const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
		await expect(range.getByText(`Times in ${zone}`, { exact: true })).toBeVisible();
		await day(range, '2026-11-03').click();
		await day(range, '2026-11-06').click();
		await typeTime(timeField(range, 'From'), '900a');
		await typeTime(timeField(range, 'To'), '530p');
		await named(range, 'button', 'Apply').click();
		await expect(range).toBeHidden();
		await expect(trigger).toHaveText(/^\s*Nov 3, 9:00\sAM\s\S+\sNov 6, 5:30\sPM\s*$/);
	});
});
