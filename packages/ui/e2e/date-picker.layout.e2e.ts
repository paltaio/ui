import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import {
	chooseCustom,
	day,
	pickerPanel,
	presetList,
	named,
	openCustom,
	panel,
	rangeTrigger,
	settle,
	timeField,
	typeTime
} from './date-picker.js';
import { holdKey } from './controls.js';
import { countChanges, focusedElement, textChanges } from './dom.js';
import { openForced, probe } from './forced-colors.js';
import { example, open } from './gallery.js';
import { box } from './geometry.js';

test.beforeEach(async ({ page }) => {
	await open(page, '/date-picker');
});

/**
 * The elements the locator matches whose text is wider than their content box, unrounded: the width
 * of a range over the text against the box's width less its padding and border. A box narrower than
 * its text by a fraction of a pixel already draws an ellipsis.
 */
const clipped = (el: Locator) =>
	el.evaluateAll((nodes) =>
		nodes.flatMap((node) => {
			const range = document.createRange();
			range.selectNodeContents(node);
			const text = range.getBoundingClientRect().width;
			const style = getComputedStyle(node);
			const room =
				node.getBoundingClientRect().width -
				[
					style.paddingLeft,
					style.paddingRight,
					style.borderLeftWidth,
					style.borderRightWidth
				].reduce((sum, width) => sum + parseFloat(width), 0);
			return text > room + 0.01 ? [`${node.textContent?.trim()}: ${text} in ${room}`] : [];
		})
	);

interface TextLine {
	/** The left of the text, from the left of the origin. */
	start: number;
	/** The line boxes the text takes. */
	lines: number;
}

/**
 * Where the text of each element the locator matches starts, from the left of `origin`, and how
 * many lines it takes, read from a range over the element's contents.
 */
async function textLines(el: Locator, origin: Locator): Promise<TextLine[]> {
	return el.evaluateAll(
		(nodes, origin) => {
			const left = origin!.getBoundingClientRect().left;
			return nodes.map((node) => {
				const range = document.createRange();
				range.selectNodeContents(node);
				const rects = [...range.getClientRects()]
					.filter((r) => r.width > 0)
					.sort((a, b) => a.top - b.top);
				let lines = 0;
				let bottom = -Infinity;
				for (const r of rects) {
					if (r.top >= bottom - 1) lines++;
					bottom = Math.max(bottom, r.bottom);
				}
				return { start: Math.min(...rects.map((r) => r.left)) - left, lines };
			});
		},
		await origin.elementHandle()
	);
}

/** The inset of every label and note from the start edge of its region. */
const inset = 16;

/** Fails unless `actual` is within 1px of `expected`. */
const near = (actual: number, expected: number, message: string) =>
	expect(
		Math.abs(actual - expected),
		`${message}: ${actual}px for ${expected}px`
	).toBeLessThanOrEqual(1);

/** The longest IANA zone name. */
const longZone = 'America/Argentina/ComodRivadavia';

test.describe('the panel layout at 1280 by 800', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	test('in forced colors a focused preset draws its ring in the same color, pressed or not', async ({
		page
	}) => {
		await openForced(page, '/date-picker');
		await rangeTrigger(page, 'Range in UTC hours', 'Period').focus();
		await page.keyboard.press('Enter');
		const range = panel(page);
		const ring = (name: string) =>
			named(range, 'button', name).evaluate((node) => ({
				pressed: node.getAttribute('aria-pressed'),
				visible: node.matches(':focus-visible'),
				color: getComputedStyle(node).outlineColor
			}));
		await expect(named(range, 'button', 'This month')).toBeFocused();
		const pressed = await ring('This month');
		await page.keyboard.press('Tab');
		await expect(named(range, 'button', 'Last 24 hours')).toBeFocused();
		const unpressed = await ring('Last 24 hours');
		expect([pressed.pressed, unpressed.pressed], 'pressed, then not').toEqual(['true', 'false']);
		expect([pressed.visible, unpressed.visible], 'both rings shown').toEqual([true, true]);
		const { color: highlightText } = await probe(page, 'color: HighlightText');
		expect(pressed.color, 'the pressed ring, against the unpressed one').toBe(unpressed.color);
		expect(pressed.color, 'the pressed ring').not.toBe(highlightText);
	});
});

test.describe('the panel layout at 390 by 844, in a zone with a long name', () => {
	test.use({
		viewport: { width: 390, height: 844 },
		// Firefox rejects the ComodRivadavia alias; it takes the zone the alias names.
		timezoneId: async ({ browserName }, use) =>
			use(browserName === 'firefox' ? 'America/Argentina/Catamarca' : longZone)
	});

	test('with Custom, the zone note takes one whole line', async ({ page }) => {
		const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
		await settle(range);
		const zone = range.locator('[data-slot="date-range-picker-zone"]');
		const [note] = await textLines(zone, range);
		expect(note.lines, 'lines of the zone note').toBe(1);
		expect(await clipped(zone), 'the zone note clipped').toEqual([]);
	});
});

test.describe('the panel layout on a touch screen', { tag: '@touch' }, () => {
	test('with Custom, From and the zone note start 16px inside the panel, and the month sits in the middle of its column', async ({
		page
	}) => {
		await rangeTrigger(page, 'Range in minutes', 'Time range').tap();
		await chooseCustom(page, 'tap');
		const range = panel(page);
		await settle(range);

		const [from] = await textLines(range.getByText('From', { exact: true }), range);
		near(from.start, inset, "From from the panel's start");
		const [note] = await textLines(range.locator('[data-slot="date-range-picker-zone"]'), range);
		near(note.start, inset, "the zone note from the panel's start");

		const sides = await range.locator('[data-slot="date-picker-main"]').evaluate(
			(main, grid) => {
				const style = getComputedStyle(main);
				const column = main.getBoundingClientRect();
				const month = grid!.getBoundingClientRect();
				return {
					before:
						month.left -
						(column.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)),
					after:
						column.right -
						parseFloat(style.borderRightWidth) -
						parseFloat(style.paddingRight) -
						month.right
				};
			},
			await range.getByRole('grid').elementHandle()
		);
		near(sides.before, sides.after, 'the space before the month, against the space after it');
	});
});

interface Growth {
	viewport: { width: number; height: number };
	/** The example's title and its trigger's name. */
	title: string;
	trigger: string;
	/** Where the trigger's top goes in the view; by default the example is scrolled into view. */
	triggerTop?: number;
}

/** One frame of the panel's box, at the time of the animation timeline it shows. */
interface Frame {
	t: number;
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** The growth at ten times its length. */
const slowGrowth =
	':root { --palta-duration-panel: 2200ms !important; --palta-duration-fast: 1200ms !important; }';

/** Scrolls the gallery by `by` pixels: the page scrolls in an inner scroller around `node`. */
async function scrollAround(node: Locator, by: number) {
	await node.evaluate((el, by) => {
		let scroller = el.parentElement;
		while (
			scroller &&
			!(
				scroller.scrollHeight > scroller.clientHeight &&
				/auto|scroll/.test(getComputedStyle(scroller).overflowY)
			)
		) {
			scroller = scroller.parentElement;
		}
		if (scroller) scroller.scrollTop += by;
		else scrollBy(0, by);
	}, by);
}

/**
 * Starts reading the box of `node` in every frame, after the frame is rendered: a message posted in
 * the frame's callback runs after its layout, resize observers and paint. A read in the callback
 * itself pairs the frame's size with the place of the frame before. The read can run after a later
 * frame, so each box takes the time of the frame it shows: the last frame time at or before the
 * time of the document's animation timeline, which the transitions run on, at the read. Two reads
 * of the same frame keep the later box. `stopFrames` returns the boxes.
 */
async function startFrames(node: Locator) {
	await node.evaluate((el) => {
		const frames: Frame[] = [];
		const sampled = window as Window & { boxes?: Frame[] };
		sampled.boxes = frames;
		const times: number[] = [];
		const channel = new MessageChannel();
		channel.port1.onmessage = () => {
			if (sampled.boxes !== frames) return;
			const now = Number(document.timeline.currentTime);
			const t = times.findLast((time) => time <= now + 0.5) ?? times[0];
			const { left, top, right, bottom } = el.getBoundingClientRect();
			if (frames.at(-1)?.t === t) frames.pop();
			frames.push({ t, left, top, right, bottom });
		};
		const sample = (time: number) => {
			if (sampled.boxes !== frames) return;
			times.push(time);
			channel.port2.postMessage(0);
			requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	});
}

async function stopFrames(page: Page): Promise<Frame[]> {
	return page.evaluate(() => {
		const sampled = window as Window & { boxes?: Frame[] };
		const frames = sampled.boxes ?? [];
		sampled.boxes = undefined;
		return frames;
	});
}

/**
 * The largest change of an edge's step from one frame to the next, per 60Hz frame, so a frame the
 * machine drops does not read as a jump.
 */
function worstStep(frames: Frame[], edge: 'left' | 'top' | 'right' | 'bottom') {
	let worst = 0;
	let last = 0;
	for (let i = 1; i < frames.length; i++) {
		const [before, now] = [frames[i - 1], frames[i]];
		const step = (now[edge] - before[edge]) / ((now.t - before.t) / (1000 / 60));
		if (i > 1) worst = Math.max(worst, Math.abs(step - last));
		last = step;
	}
	return worst;
}

/**
 * Opens the picker of the example below 600px and chooses Custom from its list with the keys, at
 * ten times the growth's length, and returns the faults of the panel's box over the frames of its
 * growth: an edge that moves against the way from its start to its end or passes its end, a step of
 * an edge that changes by more than 3px from one frame to the next, the panel closer than 8px to an
 * edge of the viewport.
 */
async function growthFaults(page: Page, growth: Growth): Promise<string[]> {
	const { viewport, title } = growth;
	const at = `${title} at ${viewport.width}${growth.triggerTop === undefined ? '' : `, trigger at ${growth.triggerTop}`}`;
	await page.setViewportSize(viewport);
	await open(page, '/date-picker');
	const trigger = rangeTrigger(page, title, growth.trigger);
	if (growth.triggerTop === undefined) {
		await example(page, title).scrollIntoViewIfNeeded();
	} else {
		// Room to scroll the trigger anywhere in the view; the page scrolls in an inner scroller.
		await example(page, title).evaluate((section) => (section.style.marginBlock = '900px'));
		await trigger.scrollIntoViewIfNeeded();
		await scrollAround(trigger, (await box(trigger)).y - growth.triggerTop);
		const top = (await box(trigger)).y;
		expect(Math.abs(top - growth.triggerTop), `${at}: the trigger's top at ${top}`).toBeLessThan(1);
	}
	await trigger.click();
	const panelNode = pickerPanel(page);
	await expect(presetList(page)).toBeVisible();
	await settle(panelNode);
	await page.addStyleTag({ content: slowGrowth });
	await startFrames(panelNode);
	await page.keyboard.press('End');
	await page.keyboard.press('Enter');
	await expect(panelNode).toHaveAttribute('data-growing', '');
	await expect(panelNode).not.toHaveAttribute('data-growing', /.*/, { timeout: 10_000 });
	await settle(panelNode);
	const frames = await stopFrames(page);
	expect(frames.length, `${at}: frames sampled`).toBeGreaterThan(60);

	const faults: string[] = [];
	const [start, end] = [frames[0], frames[frames.length - 1]];
	for (const edge of ['left', 'top', 'right', 'bottom'] as const) {
		// The way the edge goes from its start to its end; an edge that stays put has none.
		const way = Math.sign(end[edge] - start[edge]);
		const worst = { back: 0, past: 0, step: worstStep(frames, edge) };
		for (let i = 1; i < frames.length; i++) {
			const [before, now] = [frames[i - 1], frames[i]];
			const move = now[edge] - before[edge];
			worst.back = Math.max(worst.back, way === 0 ? Math.abs(move) : -move * way);
			worst.past = Math.max(worst.past, way === 0 ? 0 : (now[edge] - end[edge]) * way);
		}
		if (worst.back > 0.5) {
			faults.push(`${at}: the ${edge} moves ${worst.back}px against its way in a frame`);
		}
		if (worst.step > 3) {
			faults.push(
				`${at}: the ${edge}'s step changes by ${worst.step}px from one frame to the next`
			);
		}
		if (worst.past > 0.5) faults.push(`${at}: the ${edge} passes its end by ${worst.past}px`);
	}
	const outside = Math.max(
		...frames.map((frame) =>
			Math.max(
				8 - frame.left,
				8 - frame.top,
				frame.right - (viewport.width - 8),
				frame.bottom - (viewport.height - 8)
			)
		)
	);
	if (outside > 0.5) faults.push(`${at}: the panel ${outside}px past 8px inside the viewport`);
	return faults;
}

test.describe('the panel width in New York', () => {
	test.use({ timezoneId: 'America/New_York' });

	test('with Custom and one month, the UTC offset radios and an error leave the panel as wide as it was in every frame, and each offset label shows whole', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const viewport of [
			{ width: 700, height: 900 },
			{ width: 390, height: 844 },
			{ width: 320, height: 568 }
		]) {
			const at = `at ${viewport.width}`;
			await page.setViewportSize(viewport);
			await open(page, '/date-picker');
			const range = await openCustom(page, rangeTrigger(page, 'Range in minutes', 'Time range'));
			await settle(range);
			const before = (await box(range)).width;
			await startFrames(range);

			// 01:30 happens twice on 2026-11-01.
			await day(range, '2026-11-01').click();
			await typeTime(timeField(range, 'From'), '0130a');
			const offsets = range.getByRole('radiogroup', { name: 'UTC offset', exact: true });
			await expect(offsets.getByRole('radio')).toHaveCount(2);
			await settle(range);
			for (const label of await clipped(offsets.locator('[data-slot="radio-group-item"] > span'))) {
				faults.push(`${at}: offset label ${label}`);
			}

			// To at 00:00, before From on the same day, shows "Ends before it starts".
			await day(range, '2026-11-01').click();
			await typeTime(timeField(range, 'To'), '1200a');
			await expect(range.getByText('Ends before it starts', { exact: true })).toBeVisible();
			await settle(range);
			const widths = (await stopFrames(page)).map((frame) => frame.right - frame.left);
			expect(widths.length, `${at}: frames sampled`).toBeGreaterThan(0);
			const other = [...new Set(widths.filter((width) => Math.abs(width - before) > 0.5))];
			if (other.length > 0) faults.push(`${at}: panel widths ${other.join(', ')} for ${before}`);
		}
		expect(faults).toEqual([]);
	});
});

test.describe('the growth from the list', { tag: '@motion' }, () => {
	test('when Custom grows the panel from the list over its trigger, each edge moves one way to its end, without stopping and starting, 8px inside the viewport, at 390 and, where Custom widens the panel, at 320 with the trigger at the top, middle and bottom of the view', async ({
		page
	}) => {
		test.setTimeout(300_000);
		const growths: Growth[] = [
			{ viewport: { width: 390, height: 844 }, title: 'Range in minutes', trigger: 'Time range' }
		];
		for (const [title, trigger] of [
			['Range in minutes', 'Time range'],
			['Range in UTC hours', 'Period'],
			['Open range', 'Open range']
		]) {
			for (const triggerTop of [16, 268, 520]) {
				growths.push({ viewport: { width: 320, height: 568 }, title, trigger, triggerTop });
			}
		}
		const faults: string[] = [];
		for (const growth of growths) faults.push(...(await growthFaults(page, growth)));
		expect(faults).toEqual([]);
	});
});

test.describe('the growth at 768 and 800', { tag: '@motion' }, () => {
	test("through Custom's growth the panel's inline left and top each take one new value at most", async ({
		page
	}) => {
		const faults: string[] = [];
		for (const width of [768, 800]) {
			await page.setViewportSize({ width, height: 900 });
			await open(page, '/date-picker');
			const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
			await trigger.evaluate((node) => node.scrollIntoView({ block: 'center' }));
			await trigger.click();
			const range = panel(page);
			await expect(range).toBeVisible();
			await settle(range);
			await page.addStyleTag({ content: slowGrowth });
			// Every value the inline left and top take, from the one before Custom.
			await range.evaluate((el) => {
				const values = { left: [el.style.left], top: [el.style.top] };
				(window as Window & { inline?: typeof values }).inline = values;
				new MutationObserver(() => {
					for (const key of ['left', 'top'] as const) {
						if (values[key].at(-1) !== el.style[key]) values[key].push(el.style[key]);
					}
				}).observe(el, { attributes: true, attributeFilter: ['style'] });
			});
			await named(range, 'button', 'Custom').click();
			await expect(range).toHaveAttribute('data-growing', '');
			await expect(range).not.toHaveAttribute('data-growing', /.*/, { timeout: 10_000 });
			const values = await page.evaluate(
				() => (window as Window & { inline?: { left: string[]; top: string[] } }).inline!
			);
			for (const key of ['left', 'top'] as const) {
				const taken = values[key].slice(1);
				if (taken.length > 1) faults.push(`at ${width}: ${key} takes ${taken.join(', ')}`);
			}
		}
		expect(faults).toEqual([]);
	});
});

/** The rows at ten times their length. */
const slowRows = ':root { --palta-duration-quick: 1600ms !important; }';

/**
 * Records the panel's box in every frame, after it is rendered, while `act` opens or closes a row
 * in it, until nothing on the page animates.
 */
async function rowFrames(page: Page, act: () => Promise<unknown>) {
	const node = pickerPanel(page);
	await startFrames(node);
	await act();
	await settle(node);
	return stopFrames(page);
}

/**
 * In the custom section, makes 2026-11-03 the range, From 10:00 AM and To 9:00 with its period
 * still to type, so the next key `a` shows "Ends before it starts".
 */
async function beforeError(page: Page) {
	const range = panel(page);
	await day(range, '2026-11-03').click();
	await day(range, '2026-11-03').click();
	await typeTime(timeField(range, 'From'), '1000a');
	await typeTime(timeField(range, 'To'), '900');
	await page.mouse.move(0, 0);
}

test.describe('the panel that follows a row', { tag: '@motion' }, () => {
	test.describe('at 320 by 568', () => {
		test.use({ viewport: { width: 320, height: 568 } });

		/** The faults of a panel held at the viewport's bottom less 8px while a row moves its top. */
		function heldFaults(what: string, frames: Frame[]) {
			const faults: string[] = [];
			expect(frames.length, `${what}: frames sampled`).toBeGreaterThan(20);
			const heights = frames.map((frame) => frame.bottom - frame.top);
			// Precondition: the row changes the panel's height.
			expect(
				Math.max(...heights) - Math.min(...heights),
				`${what}: the panel's height changes`
			).toBeGreaterThan(10);
			const off = Math.max(...frames.map((frame) => Math.abs(frame.bottom - 560)));
			if (off > 0.5) faults.push(`${what}: the bottom ${off}px off 560`);
			const step = worstStep(frames, 'top');
			if (step > 3) faults.push(`${what}: the top's step changes by ${step}px`);
			return faults;
		}

		/** Opens "Range in minutes" with its trigger's top at 80 and shows the custom section. */
		async function openAt80(page: Page) {
			const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
			await example(page, 'Range in minutes').evaluate(
				(section) => (section.style.marginBlock = '900px')
			);
			await trigger.scrollIntoViewIfNeeded();
			await scrollAround(trigger, (await box(trigger)).y - 80);
			const range = await openCustom(page, trigger);
			await expect(pickerPanel(page)).not.toHaveAttribute('data-growing', /.*/);
			await settle(range);
			await page.addStyleTag({ content: slowRows });
			return range;
		}

		test.describe('in Santiago', () => {
			test.use({ timezoneId: 'America/Santiago' });

			test('while the error line opens and closes, the bottom holds 8px inside the viewport and the top moves without stopping and starting', async ({
				page
			}) => {
				const range = await openAt80(page);
				await beforeError(page);
				const faults = heldFaults(
					'the error line opening',
					await rowFrames(page, () => page.keyboard.type('a'))
				);
				await expect(range.getByText('Ends before it starts', { exact: true })).toBeVisible();
				await timeField(range, 'To').locator('[data-segment="hour"]').click();
				faults.push(
					...heldFaults(
						'the error line closing',
						await rowFrames(page, () => page.keyboard.type('11'))
					)
				);
				await expect(range.getByText('Ends before it starts', { exact: true })).toBeHidden();
				expect(faults).toEqual([]);
			});
		});
	});
});

/** Clicks the trigger at the center of its value text, with real pointer input. */
async function clickText(trigger: Locator) {
	const text = await box(trigger.locator('[data-slot="date-picker-value"]'));
	await trigger.page().mouse.click(text.x + text.width / 2, text.y + text.height / 2);
}

/** Focuses the trigger as the keyboard leaves it: focused, then a key pressed. */
async function keyboardFocus(trigger: Locator) {
	await trigger.focus();
	await trigger.page().keyboard.press('Shift');
}

/** A step on the trigger: a click on its text or its padding, focus from the keyboard, or Escape. */
type TriggerStep = 'text' | 'padding' | 'keys' | 'Escape';

/** Runs the steps on the trigger, each click opening the panel and each Escape closing it. */
async function runSteps(page: Page, trigger: Locator, steps: readonly TriggerStep[], what: string) {
	for (const step of steps) {
		if (step === 'keys') {
			await keyboardFocus(trigger);
		} else if (step === 'Escape') {
			await page.keyboard.press('Escape');
			await expect(pickerPanel(page), what).toHaveCount(0);
		} else {
			if (step === 'padding') {
				const { height } = await box(trigger);
				await trigger.click({ position: { x: 2, y: height / 2 } });
			} else {
				await clickText(trigger);
			}
			await expect(pickerPanel(page), what).toBeVisible();
		}
	}
}

test.describe('Tab after a pointer press', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("after a click on the trigger's text or its padding opens the list, also after Escape, after focus from the keyboard and after a second click, Shift+Tab and Tab move focus as they do from the closed trigger", async ({
		page
	}) => {
		const sequences: [string, TriggerStep[]][] = [
			['a click on the text', ['text']],
			['a click on the padding', ['padding']],
			['a click on the text, then Escape', ['text', 'Escape']],
			['focus from the keyboard, then a click on the text', ['keys', 'text']],
			['a click on the text, Escape and a click on the text', ['text', 'Escape', 'text']],
			[
				'a click on the text, Escape, a click on the text and Escape',
				['text', 'Escape', 'text', 'Escape']
			]
		];
		const faults: string[] = [];
		for (const [title, name, keys] of [
			['Range in minutes', 'Time range', ['Shift+Tab']],
			['Missing start', 'Range from the URL', ['Shift+Tab', 'Tab']]
		] as const) {
			for (const key of keys) {
				await open(page, '/date-picker');
				let trigger = rangeTrigger(page, title, name);
				await trigger.focus();
				await page.keyboard.press(key);
				const expected = await focusedElement(page);
				for (const [how, steps] of sequences) {
					const what = `${title}, ${key} after ${how}`;
					await open(page, '/date-picker');
					trigger = rangeTrigger(page, title, name);
					await trigger.scrollIntoViewIfNeeded();
					await runSteps(page, trigger, steps, what);
					await page.keyboard.press(key);
					await expect(trigger, what).toHaveAttribute('aria-expanded', 'false');
					await expect(pickerPanel(page), what).toHaveCount(0);
					const now = await focusedElement(page);
					if (now !== expected) faults.push(`${what}: focus on ${now}, not ${expected}`);
				}
			}
		}
		expect(faults).toEqual([]);
	});
});

test.describe('held keys with the preset list showing', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	/** The compact pickers with presets: the example's title and the trigger's name. */
	const pickers = [
		['Range in minutes', 'Time range'],
		['Expiry', 'Expires']
	] as const;

	/** Whether the trigger's panel shows the preset list once nothing on the page animates. */
	async function isOpen(trigger: Locator) {
		const page = trigger.page();
		await settle(trigger);
		await frames(page, 2);
		const expanded = await trigger.getAttribute('aria-expanded');
		const panels = await pickerPanel(page).count();
		expect(panels, `the panels while aria-expanded is ${expanded}`).toBe(
			expanded === 'true' ? 1 : 0
		);
		if (expanded === 'true') await expect(presetList(page)).toBeVisible();
		return expanded === 'true';
	}

	/** The trigger of a picker, and the readout of its value. */
	const parts = (page: Page, title: string, name: string) => ({
		trigger: rangeTrigger(page, title, name),
		output: example(page, title).locator('output')
	});

	test('after Home and Arrow Down, Space or Enter held chooses once and leaves the panel closed, however it opened', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const [title, name] of pickers) {
			for (const key of [' ', 'Enter']) {
				for (const how of ['a click', 'Enter', 'Space']) {
					const what = `${title}, ${key === ' ' ? 'Space' : key} held after opening by ${how}`;
					await open(page, '/date-picker');
					const { trigger, output } = parts(page, title, name);
					await trigger.scrollIntoViewIfNeeded();
					if (how === 'a click') {
						await clickText(trigger);
					} else {
						await trigger.focus();
						await page.keyboard.press(how === 'Enter' ? 'Enter' : ' ');
					}
					await expect(presetList(page), what).toBeVisible();
					await page.keyboard.press('Home');
					await page.keyboard.press('ArrowDown');
					const values = await textChanges(output);
					const opens = await countChanges(trigger, 'aria-expanded', 'true');
					await holdKey(page, key);
					if (await isOpen(trigger)) faults.push(`${what}: the panel is open after the release`);
					const seen = await values();
					if (seen.length !== 1) faults.push(`${what}: values ${JSON.stringify(seen)}`);
					const opened = await opens();
					if (opened > 0) faults.push(`${what}: ${opened} reopens after the choice`);
				}
			}
		}
		expect(faults).toEqual([]);
	});

	test('on the closed trigger, Enter held opens the panel once, keeps it open and chooses nothing', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const [title, name] of pickers) {
			await open(page, '/date-picker');
			const { trigger, output } = parts(page, title, name);
			await trigger.scrollIntoViewIfNeeded();
			const values = await textChanges(output);
			const opens = await countChanges(trigger, 'aria-expanded', 'true');
			await trigger.focus();
			await holdKey(page, 'Enter');
			if (!(await isOpen(trigger))) faults.push(`${title}: the panel is closed after the release`);
			const seen = await values();
			if (seen.length > 0) faults.push(`${title}: values ${JSON.stringify(seen)}`);
			const opened = await opens();
			if (opened !== 1) faults.push(`${title}: the panel opened ${opened} times, not once`);
		}
		expect(faults).toEqual([]);
	});

	test('on the closed trigger, Space held opens the panel once, on release, and chooses nothing', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const [title, name] of pickers) {
			await open(page, '/date-picker');
			const { trigger, output } = parts(page, title, name);
			await trigger.scrollIntoViewIfNeeded();
			const values = await textChanges(output);
			const opens = await countChanges(trigger, 'aria-expanded', 'true');
			await trigger.focus();
			await holdKey(page, ' ', async () => {
				if ((await opens()) > 0) faults.push(`${title}: the panel opened before the release`);
			});
			if (!(await isOpen(trigger))) faults.push(`${title}: the panel is closed after the release`);
			const seen = await values();
			if (seen.length > 0) faults.push(`${title}: values ${JSON.stringify(seen)}`);
			const opened = await opens();
			if (opened !== 1) faults.push(`${title}: the panel opened ${opened} times, not once`);
		}
		expect(faults).toEqual([]);
	});
});

/** Where focus is once the panel takes it, and the elements that show a focus ring. */
async function focusState(page: Page, trigger: Locator) {
	const panelNode = pickerPanel(page);
	await expect
		.poll(() => panelNode.evaluate((el) => el.contains(document.activeElement)), {
			message: 'focus inside the panel'
		})
		.toBe(true);
	return panelNode.evaluate(
		(el, button) => {
			const active = document.activeElement!;
			return {
				active: active.getAttribute('aria-label') ?? active.textContent?.trim().slice(0, 30),
				day: active.matches('[data-slot="calendar-day"]'),
				activeRing: active.matches(':focus-visible'),
				rings: [
					...[...el.querySelectorAll(':focus-visible')].map(
						(node) => node.getAttribute('aria-label') ?? node.textContent?.trim().slice(0, 30)
					),
					...((button as Element).matches(':focus-visible') ? ['the trigger'] : [])
				]
			};
		},
		await trigger.elementHandle()
	);
}

test.describe('focus after a pointer open', () => {
	test.describe('at 390 by 844', () => {
		test.use({ viewport: { width: 390, height: 844 } });

		test('Custom chosen with a click, after a mouse open or a keyboard open, focuses a day with no focus ring', async ({
			page
		}) => {
			const faults: string[] = [];
			for (const how of ['a mouse open', 'a keyboard open']) {
				const what = `after ${how}`;
				await open(page, '/date-picker');
				const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
				await trigger.scrollIntoViewIfNeeded();
				if (how === 'a mouse open') {
					await clickText(trigger);
				} else {
					await keyboardFocus(trigger);
					await page.keyboard.press('Enter');
				}
				await expect(presetList(page), what).toBeVisible();
				await page.getByRole('option', { name: 'Custom', exact: true }).click();
				await expect(panel(page), what).toBeVisible();
				const state = await focusState(page, trigger);
				// Precondition: Custom puts focus on a day.
				expect(state.day, `${what}: focus on ${state.active}`).toBe(true);
				if (state.rings.length > 0) faults.push(`${what}: rings on ${state.rings.join(', ')}`);
			}
			expect(faults).toEqual([]);
		});
	});

	test('after a mouse open at 390, Custom chosen by End and Enter focuses a day with its focus ring', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/date-picker');
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		await trigger.scrollIntoViewIfNeeded();
		await clickText(trigger);
		await expect(presetList(page)).toBeVisible();
		await page.keyboard.press('End');
		await page.keyboard.press('Enter');
		await expect(panel(page)).toBeVisible();
		const state = await focusState(page, trigger);
		// Precondition: Custom puts focus on a day.
		expect(state.day, `focus on ${state.active}`).toBe(true);
		expect(state.activeRing, `a ring on ${state.active}`).toBe(true);
	});
});

test.describe('Tab with the list showing', () => {
	test('below 600px Tab and Shift+Tab close the panel, also where the trigger is the only tab stop of a dialog or the last of the page', async ({
		page
	}) => {
		for (const viewport of [
			{ width: 390, height: 844 },
			{ width: 320, height: 568 }
		]) {
			await page.setViewportSize(viewport);
			for (const key of ['Tab', 'Shift+Tab']) {
				for (const where of ['in a dialog', 'last on the page']) {
					const name = `${where}, ${key} at ${viewport.width}`;
					await open(page, '/date-picker');
					let trigger: Locator;
					if (where === 'in a dialog') {
						await named(example(page, 'In a dialog'), 'button', 'Pause alerts').click();
						const dialog = page.getByRole('dialog', { name: 'Pause alerts', exact: true });
						await expect(dialog).toBeVisible();
						trigger = named(dialog, 'combobox', 'Resume on');
					} else {
						trigger = rangeTrigger(page, 'Missing start', 'Range from the URL');
					}
					await trigger.focus();
					await page.keyboard.press('Enter');
					await expect(presetList(page), name).toBeVisible();
					await page.keyboard.press(key);
					await expect(trigger, name).toHaveAttribute('aria-expanded', 'false');
					await expect(pickerPanel(page), name).toHaveCount(0);
				}
			}
		}
	});
});

test.describe('the preset list on a touch screen', { tag: '@touch' }, () => {
	test('the rows are as tall as a touch row, and a tap on one commits it and closes the list', async ({
		page
	}) => {
		const trigger = rangeTrigger(page, 'Range in minutes', 'Time range');
		await trigger.tap();
		const list = presetList(page);
		await expect(list).toBeVisible();
		const [heights, rowHeight] = await list.evaluate((node) => {
			const probe = document.createElement('div');
			probe.style.blockSize = 'var(--palta-row-h)';
			node.append(probe);
			const row = probe.getBoundingClientRect().height;
			probe.remove();
			return [
				[
					...new Set(
						[...node.querySelectorAll('[role="option"]')].map(
							(option) => option.getBoundingClientRect().height
						)
					)
				],
				row
			];
		});
		expect(
			heights.filter((height) => Math.abs(height - rowHeight) > 0.5),
			`rows other than the ${rowHeight}px touch row`
		).toEqual([]);
		await page.getByRole('option', { name: 'Last 7 days', exact: true }).tap();
		await expect(list).toBeHidden();
		await expect(example(page, 'Range in minutes').locator('output')).toContainText(
			'"preset":"7d"'
		);
	});
});
