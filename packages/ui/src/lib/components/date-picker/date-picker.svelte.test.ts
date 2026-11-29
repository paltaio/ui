import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { day, dayButton, focusedDay, selectedDays } from '../calendar/calendar.test.utils.js';
import { focus, frames, parkMouse } from '../shared.test.utils.js';
import { near, outline, rect, settle } from '../style.test.utils.js';
import type { Part } from '../time-field/clock.js';
import { key, type } from '../time-field/time-field.test.utils.js';
import DatePickerHarness from './DatePickerHarness.test.svelte';

const dateTrigger = () => page.getByRole('combobox', { name: 'Expires', exact: true });
const rangeTrigger = () => page.getByRole('combobox', { name: 'Time range', exact: true });
const datePanel = () => page.getByRole('dialog', { name: 'Choose a date', exact: true });
const rangePanel = () => page.getByRole('dialog', { name: 'Choose a range', exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const from = () => page.getByRole('group', { name: 'From', exact: true });
const to = () => page.getByRole('group', { name: 'To', exact: true });
const output = () => page.getByTestId('value');
const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

/** The segment of the time field `field` for `part`. */
function segment(field: Locator, part: Part) {
	const node = field.element().querySelector<HTMLElement>(`[data-segment="${part}"]`);
	if (!node) throw new Error(`the time field has no ${part} segment`);
	return node;
}

/** Whether every segment of the time field `field` is disabled. */
const disabledTime = (field: Locator) =>
	[...field.element().querySelectorAll('[role="spinbutton"]')].every(
		(node) => node.getAttribute('aria-disabled') === 'true'
	);

/** The time the field `field` shows, as its segments read it: "09:00 AM". */
function shownTime(field: Locator) {
	const [hour, minute, period] = (['hour', 'minute', 'dayPeriod'] as const).map(
		(part) => segment(field, part).textContent
	);
	return `${hour}:${minute} ${period}`;
}

/**
 * Types `text` into the time field `field` from its hour, one character at a time, each into the
 * segment focused when it arrives. On the `en` locale, `900a` is 09:00 and `530p` is 17:30.
 */
async function typeTime(field: Locator, text: string) {
	segment(field, 'hour').focus();
	await type(text);
}

const presetList = () => page.getByRole('listbox', { name: 'Presets', exact: true });
const option = (name: string) => page.getByRole('option', { name, exact: true });

/**
 * Opens the range picker, shows its custom section and waits for the panel to grow, so a press
 * inside it lands where the element shows: Custom is the last option of the list when the panel
 * opens on one, else a button in the presets column.
 */
async function openCustom() {
	await rangeTrigger().click();
	await expect.poll(() => presetList().query() ?? rangePanel().query()).not.toBeNull();
	if (presetList().query()) await option('Custom').click();
	else await button('Custom').click();
	await expect.element(rangePanel()).toBeVisible();
	await frames(2);
	await settle(rangePanel().element());
}

// The preset buttons, their commit rules and their focus are the wide layout's; below 600px the
// presets are a list the trigger drives, whose tests set the viewport.
beforeEach(() => page.viewport(1280, 800));
afterEach(parkMouse);

test("the trigger takes the Field's description, error and required state, and opens on ArrowDown", async () => {
	await render(DatePickerHarness, { required: true, error: 'Pick a day after today' });
	const trigger = dateTrigger();
	await expect.element(trigger).toHaveAttribute('aria-invalid', 'true');
	await expect.element(trigger).toHaveAttribute('aria-required', 'true');
	await expect
		.element(trigger)
		.toHaveAccessibleDescription(/A picked day expires at the end of that day\./);

	focus(trigger);
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(datePanel()).toBeVisible();
});

test('the trigger shows a medium date for a day, and Until for a range with no start', async () => {
	const { rerender } = await render(DatePickerHarness, { value: { day: '2026-12-10' } });
	const medium = new Intl.DateTimeFormat('en', {
		dateStyle: 'medium',
		calendar: 'gregory',
		timeZone: 'UTC'
	}).format(Date.UTC(2026, 11, 10));
	await expect.element(dateTrigger()).toHaveTextContent(medium);

	await rerender({
		kind: 'range',
		range: { start: null, end: Date.parse('2026-11-06T12:00:00Z') }
	});
	await expect.poll(() => text(rangeTrigger())).toMatch(/^Until \S/);
});

test('a preset and a day each commit once and close; a value from outside and the pressed preset call nothing', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(DatePickerHarness, { value: { preset: '30' }, onValueChange });
	await dateTrigger().click();
	await expect.element(datePanel()).toBeVisible();
	await button('90 days').click();
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ preset: '90' });
	await expect.element(output()).toHaveTextContent('{"preset":"90"}');

	await dateTrigger().click();
	await (await day('2026-11-20')).click();
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenCalledTimes(2);
	expect(onValueChange).toHaveBeenLastCalledWith({ day: '2026-11-20' });
	await expect.element(output()).toHaveTextContent('{"day":"2026-11-20"}');

	await rerender({ value: { preset: '365' } });
	await expect.element(dateTrigger()).toHaveTextContent('365 days');
	expect(onValueChange).toHaveBeenCalledTimes(2);

	await dateTrigger().click();
	await button('365 days').click();
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('a day scrolled into view as Custom grows the panel leaves the panel unscrolled', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	const panel = rangePanel().element();
	// The panel open and measured at the size of its presets.
	await settle(panel);
	await frames(2);
	// In the same task as the press, before the panel has grown to its new content.
	(button('Custom').element() as HTMLElement).click();
	flushSync();
	const days = panel.querySelectorAll('[data-slot="calendar-day"]');
	const last = days[days.length - 1];
	expect(
		last.getBoundingClientRect().bottom,
		'the last day starts under the panel edge'
	).toBeGreaterThan(panel.getBoundingClientRect().bottom);
	last.scrollIntoView({ block: 'nearest' });
	expect(panel.scrollTop).toBe(0);
});

test('the time fields wait for their days, and an end before the start or an empty time shows its error and disables Apply', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	await expect.poll(() => disabledTime(from()), { message: 'From with no day' }).toBe(true);

	await (await day('2026-11-03')).click();
	await expect.poll(() => disabledTime(from()), { message: 'From with a start day' }).toBe(false);
	expect(disabledTime(to()), 'To with no end day').toBe(true);
	await (await day('2026-11-03')).click();
	await expect.poll(() => disabledTime(to()), { message: 'To with an end day' }).toBe(false);

	await typeTime(from(), '1000a');
	await typeTime(to(), '900a');
	await expect.element(to()).toHaveAccessibleDescription(/Ends before it starts/);
	await expect.element(button('Apply')).toBeDisabled();

	// Backspace on the day period empties it, so To holds no time.
	segment(to(), 'dayPeriod').focus();
	await key('Backspace');
	await expect.element(to()).toHaveAccessibleDescription(/Enter a time/);
	await expect.element(button('Apply')).toBeDisabled();
});

test('a range picker with no presets has no Custom button and shows the calendar at once', async () => {
	await render(DatePickerHarness, { kind: 'range', presets: [] });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await expect.element(rangePanel().getByRole('grid').first()).toBeVisible();
	expect(button('Custom').query()).toBeNull();
});

test('with no value the trigger carries data-placeholder, and a disabled picker disables it', async () => {
	const { rerender } = await render(DatePickerHarness);
	await expect.element(dateTrigger()).toHaveAttribute('data-placeholder', '');

	await rerender({ disabled: true });
	await expect.element(dateTrigger()).toBeDisabled();
});

test('closing the panel drops the draft: opening again shows the applied range', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	await (await day('2026-11-03')).click();
	await (await day('2026-11-06')).click();
	await button('Apply').click();
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');

	const applied = ['2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await expect.poll(selectedDays).toEqual(applied);
	await (await day('2026-11-08')).click();
	await expect.poll(selectedDays).toEqual(['2026-11-08']);
	await userEvent.keyboard('{Escape}');
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.poll(() => rangePanel().query(), { message: 'the exit ended' }).toBeNull();

	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await expect.poll(selectedDays).toEqual(applied);
});

test('Apply with a start day and no end day applies a range open to now', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	await (await day('2026-11-03')).click();
	await button('Apply').click();
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(JSON.parse(output().element().textContent ?? '').end).toBeNull();
	await expect.poll(() => text(rangeTrigger())).toMatch(/\S - now$/);
});

test('a range with neither start nor end opens on Custom, with Apply disabled while there is no start day', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { start: null, end: null } });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await expect.element(button('Custom')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(button('Apply')).toBeDisabled();
});

test('while the custom section shows only Custom is pressed, and the current preset closes it with no change', async () => {
	const onValueChange = vi.fn();
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' }, onValueChange });
	await openCustom();
	const pressed = [...rangePanel().element().querySelectorAll('[aria-pressed="true"]')].map(
		(node) => node.textContent?.trim()
	);
	expect(pressed).toEqual(['Custom']);

	await button('Any time').click();
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('pressing the picked day again closes the panel and calls nothing', async () => {
	const onValueChange = vi.fn();
	await render(DatePickerHarness, { value: { day: '2026-11-20' }, onValueChange });
	await dateTrigger().click();
	await expect.element(datePanel()).toBeVisible();
	await (await day('2026-11-20')).click();
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('an invalid day, a start that is not a number, an end before the start and an end at the first instant of Date render the placeholder', async () => {
	const date = await render(DatePickerHarness, { value: { day: '2026-02-30' } });
	await expect.element(dateTrigger()).toHaveTextContent('Pick a date');
	date.unmount();

	for (const range of [
		{ start: Number.NaN, end: null },
		{ start: 2, end: 1 },
		// The first instant of Date's range: the millisecond before it is outside the range.
		{ start: null, end: -8.64e15 }
	]) {
		const picker = await render(DatePickerHarness, { kind: 'range', range });
		await expect
			.poll(() => text(rangeTrigger()), { message: `${range.start} to ${range.end}` })
			.toBe('Pick a range');
		picker.unmount();
	}
});

test('an edited From keeps its time when a new range starts', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	await (await day('2026-11-03')).click();
	await expect.poll(() => disabledTime(from()), { message: 'From with a start day' }).toBe(false);
	await typeTime(from(), '900a');
	await (await day('2026-11-05')).click();
	await (await day('2026-11-07')).click();
	await expect.poll(() => shownTime(from())).toBe('09:00 AM');
});

test('reopened during its exit while Custom grows it, the panel keeps the custom section, its days, the partial From and the size it grew to', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	const panel = rangePanel().element() as HTMLElement;
	await settle(panel);
	await frames(2);
	// A 4s growth is still running when the panel opens again.
	panel.style.setProperty('--palta-duration-panel', '4s');
	await button('Custom').click();
	await (await day('2026-11-03')).click();
	await expect.poll(() => disabledTime(from()), { message: 'From with a start day' }).toBe(false);
	// Two Backspaces empty the hour of 12:00 AM, so From holds a partial time and no value.
	segment(from(), 'hour').focus();
	await key('Backspace');
	await key('Backspace');
	expect(segment(from(), 'hour').hasAttribute('data-placeholder'), 'the hour emptied').toBe(true);
	expect(segment(from(), 'minute').hasAttribute('data-placeholder'), 'the minute kept').toBe(false);

	// Escape starts the exit, and the trigger, pressed in the same task, opens the panel again before
	// the exit ends.
	await key('Escape');
	expect(panel.getAttribute('data-state'), 'the panel closing').toBe('closed');
	const growth = () =>
		panel
			.getAnimations()
			.some(
				(a) =>
					a instanceof CSSTransition &&
					(a.transitionProperty === 'width' || a.transitionProperty === 'height')
			);
	expect(growth(), 'the growth runs at the open').toBe(true);
	const before = { width: panel.offsetWidth, height: panel.offsetHeight };
	(rangeTrigger().element() as HTMLElement).click();
	flushSync();

	const sizes: { width: number; height: number }[] = [];
	for (let i = 0; i < 6; i++) {
		await frames(1);
		const shown = rangePanel().element() as HTMLElement;
		sizes.push({ width: shown.offsetWidth, height: shown.offsetHeight });
	}
	await expect.element(rangePanel()).toHaveAttribute('data-state', 'open');
	await expect.element(button('Custom')).toHaveAttribute('aria-pressed', 'true');
	expect(selectedDays(), 'the days').toEqual(['2026-11-03']);
	expect(segment(from(), 'hour').hasAttribute('data-placeholder'), 'the hour empty').toBe(true);
	expect(segment(from(), 'minute').hasAttribute('data-placeholder'), 'the minute kept').toBe(false);
	expect(
		sizes.filter((size) => size.width < before.width - 1 || size.height < before.height - 1),
		`frames smaller than at the open, ${before.width}x${before.height}`
	).toEqual([]);
});

test('with a day picked, Enter opens the panel with focus on that day', async () => {
	await render(DatePickerHarness, { value: { day: '2026-11-20' } });
	focus(dateTrigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(datePanel()).toBeVisible();
	await expect.poll(focusedDay).toBe('2026-11-20');
});

test('the panel opens with focus on the pressed preset, also when it is not the first', async () => {
	await render(DatePickerHarness, { value: { preset: '90' } });
	await dateTrigger().click();
	await expect.element(datePanel()).toBeVisible();
	await expect.element(button('90 days')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(button('90 days')).toHaveFocus();
});

test('with no end day, a From after now shows its error', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	// 23:00 on 2026-11-11 is after Config now, 2026-11-10T12:00Z, in every zone.
	await (await day('2026-11-11')).click();
	await expect.poll(() => disabledTime(from()), { message: 'From with a start day' }).toBe(false);
	await typeTime(from(), '1100p');
	await expect.element(from()).toHaveAccessibleDescription(/Starts after now/);
});

test('a click on the trigger reports opening once, and turning disabled closes the open panel', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(DatePickerHarness, { onOpenChange });
	await dateTrigger().click();
	await expect.element(datePanel()).toBeVisible();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);

	await rerender({ disabled: true });
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
});

test('a picked day is the value by the time the panel reports closing', async () => {
	const seen: unknown[] = [];
	await render(DatePickerHarness, {
		value: { preset: '30' },
		onClose: (value) => seen.push(value)
	});
	await dateTrigger().click();
	await (await day('2026-11-20')).click();
	await expect.element(dateTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(seen).toEqual([JSON.parse(text(output()))]);
});

test('a click on the range trigger reports opening once', async () => {
	const onOpenChange = vi.fn();
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' }, onOpenChange });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('with a Config now that is not a number or after 9999-12-31, Apply is disabled for a start after the clock', async () => {
	// The 15th of next month, after the clock.
	const next = new Date();
	next.setMonth(next.getMonth() + 1, 15);
	const target = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-15`;
	// 10000-01-02 UTC is in the year 10000 in every zone.
	for (const now of [Number.NaN, Date.parse('+010000-01-02T00:00:00Z')]) {
		const picker = await render(DatePickerHarness, { kind: 'range', range: { preset: '' }, now });
		await openCustom();
		if (!dayButton(target)) await button('Next month').click();
		await (await day(target)).click();
		await expect.element(button('Apply'), { message: String(now) }).toBeDisabled();
		picker.unmount();
	}
});

test('the zone note shows only with the custom section, in the main column after the times and before the footer', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	const panel = rangePanel().element();
	const zone = () => panel.querySelector('[data-slot="date-range-picker-zone"]');
	expect(zone(), 'the zone note with the presets alone').toBeNull();

	await button('Custom').click();
	await expect.poll(zone, { message: 'the zone note with Custom' }).not.toBeNull();
	const note = zone()!;
	const main = panel.querySelector('[data-slot="date-picker-main"]');
	const times = panel.querySelector('[data-slot="date-range-picker-times"]')!;
	const footer = panel.querySelector('[data-slot="date-range-picker-footer"]');
	const follows = (a: Node, b: Node) =>
		Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && !a.contains(b);
	expect(
		{
			inMain: main?.contains(note) ?? false,
			afterTimes: follows(times, note),
			beforeFooter: footer !== null && follows(note, footer)
		},
		'the place of the zone note'
	).toEqual({ inMain: true, afterTimes: true, beforeFooter: true });
});

test('a preset focused from the keyboard draws its ring 2px inside, pressed or not', async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	const ring = (name: string) => {
		const node = button(name).element();
		return { visible: node.matches(':focus-visible'), offset: outline(node)[2] };
	};
	focus(rangeTrigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(button('Any time')).toHaveFocus();
	await userEvent.tab();
	await expect.element(button('Custom')).toHaveFocus();
	expect(ring('Custom'), 'Custom').toEqual({ visible: true, offset: '-2px' });
	await userEvent.tab({ shift: true });
	await expect.element(button('Any time')).toHaveFocus();
	expect(ring('Any time'), 'the pressed preset').toEqual({ visible: true, offset: '-2px' });
});

/** The inset of every label and note from the start edge of its region. */
const inset = 16;
/** The width of the rule at the main column's start edge. */
const rule = 1;

/**
 * Where the text of `node` starts and how many line boxes it takes, from a range over each of its
 * text nodes; empty elements inside it, such as a Button's hit area, are not text.
 */
function textLine(node: Element) {
	const rects: DOMRect[] = [];
	const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
	for (let text = walker.nextNode(); text; text = walker.nextNode()) {
		const range = document.createRange();
		range.selectNodeContents(text);
		rects.push(...[...range.getClientRects()].filter((box) => box.width > 0));
	}
	rects.sort((a, b) => a.top - b.top);
	let lines = 0;
	let bottom = -Infinity;
	for (const box of rects) {
		if (box.top >= bottom - 1) lines++;
		bottom = Math.max(bottom, box.bottom);
	}
	return { start: Math.min(...rects.map((box) => box.left)), lines };
}

/**
 * Opens the range picker's custom section in a viewport `viewportWidth` wide and 800 high, and waits
 * for it to grow.
 */
async function openCustomAt(viewportWidth = 1280) {
	await page.viewport(viewportWidth, 800);
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await openCustom();
	return rangePanel().element();
}

test("in the wide layout each preset's text starts 16px inside the panel on one line with its end padding equal to its start, and From starts 16px inside the main column", async () => {
	const panel = await openCustomAt();
	const panelStart = rect(panel).left;
	const presets = page.getByRole('group', { name: 'Presets', exact: true }).element();
	for (const preset of presets.querySelectorAll('button')) {
		const name = preset.textContent?.trim();
		const { start, lines } = textLine(preset);
		near(start - panelStart, inset, `${name}: its text from the panel's start`);
		expect(lines, `${name}: lines`).toBe(1);
		const style = getComputedStyle(preset);
		expect(style.paddingInlineEnd, `${name}: its end padding`).toBe(style.paddingInlineStart);
	}
	const mainStart = rect(panel.querySelector('[data-slot="date-picker-main"]')!).left;
	near(
		textLine(page.getByText('From', { exact: true }).element()).start,
		mainStart + rule + inset,
		"From's text from the main column's start"
	);
});

test('in the wide layout the time fields fill their columns, To starts at the second month, and the times sit 16px under the calendar with the zone note 8px under them', async () => {
	const panel = await openCustomAt();
	for (const [name, field] of [
		['From', from()],
		['To', to()]
	] as const) {
		const control = field.element().parentElement!;
		const column = control.closest('[data-slot="date-range-picker-time"]')!;
		near(rect(control).width, rect(column).width, `${name}'s width in its column`);
	}
	const grids = panel.querySelectorAll('[role="grid"]');
	expect(grids, 'the months').toHaveLength(2);
	near(
		rect(to().element().parentElement!).left,
		rect(grids[1]).left,
		"To's start at the second month"
	);

	const [calendar, times, zone] = [
		'range-calendar',
		'date-range-picker-times',
		'date-range-picker-zone'
	].map((name) => rect(panel.querySelector(`[data-slot="${name}"]`)!));
	near(times.top - calendar.bottom, 16, 'the times under the calendar');
	near(zone.top - times.bottom, 8, 'the zone note under the times');
});

test('in the wide layout Apply sits in a footer that spans the panel under a 1px rule, 16px before its end', async () => {
	const panel = await openCustomAt();
	const footer = panel.querySelector('[data-slot="date-range-picker-footer"]');
	const apply = button('Apply').element();
	expect(footer?.contains(apply), 'Apply in the footer').toBe(true);
	const [panelBox, footerBox] = [rect(panel), rect(footer!)];
	near(footerBox.left, panelBox.left, "the footer's start at the panel's");
	near(footerBox.right, panelBox.right, "the footer's end at the panel's");
	expect(getComputedStyle(footer!).borderTopWidth, 'the rule').toBe('1px');
	near(panelBox.right - rect(apply).right, inset, "Apply before the panel's end");
});

test('from 600 to 767px wide the custom range shows one month, beside the presets', async () => {
	const panel = await openCustomAt(640);
	const grids = panel.querySelectorAll('[role="grid"]');
	expect(grids, 'the months').toHaveLength(1);
	const presets = rect(page.getByRole('group', { name: 'Presets', exact: true }).element());
	expect(presets.right, 'the presets before the month').toBeLessThanOrEqual(
		rect(grids[0]).left + 0.5
	);
});

test("in the wide layout the presets sit 4px inside their column on every side, and their corners nest in the panel's", async () => {
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
	await rangeTrigger().click();
	await expect.element(rangePanel()).toHaveAttribute('data-layout', 'wide');
	const panel = rangePanel().element();
	await frames(2);
	await settle(panel);
	const side = panel.querySelector('[data-slot="date-picker-side"]')!;
	const presets = [...side.querySelectorAll('button')].map(rect);
	const space = (when: string) => {
		const sideBox = rect(side);
		const boxes = [...side.querySelectorAll('button')].map(rect);
		near(boxes[0].top - sideBox.top, 4, `${when}: above the first preset`, 0.5);
		near(boxes[0].left - sideBox.left, 4, `${when}: before the first preset`, 0.5);
		const end = Math.max(...boxes.map((box) => box.right));
		near(sideBox.right - end, 4, `${when}: after the presets`, 0.5);
	};
	space('the presets only');
	const panelBox = rect(panel);
	near(presets[0].top - panelBox.top, 4, "the first preset under the panel's top", 0.5);
	near(
		panelBox.bottom - presets[presets.length - 1].bottom,
		4,
		"the last preset above the panel's bottom",
		0.5
	);
	near(
		parseFloat(getComputedStyle(side.querySelector('button')!).borderTopLeftRadius),
		parseFloat(getComputedStyle(panel).borderTopLeftRadius) - 4,
		"the preset's corner radius, against the panel's less 4px",
		0.5
	);

	await button('Custom').click();
	await expect.element(button('Custom')).toHaveAttribute('aria-pressed', 'true');
	await frames(2);
	await settle(panel);
	space('with Custom');
});

test('in the compact layout From sits above To, both as wide as the main column content', async () => {
	for (const [viewportWidth, viewportHeight] of [
		[390, 844],
		[320, 568]
	] as const) {
		await page.viewport(viewportWidth, viewportHeight);
		const picker = await render(DatePickerHarness, { kind: 'range', range: { preset: '' } });
		await openCustom();
		const panel = rangePanel().element();
		await expect.element(rangePanel()).toHaveAttribute('data-layout', 'compact');
		const at = `at ${viewportWidth}`;
		const main = panel.querySelector('[data-slot="date-picker-main"]')!;
		const style = getComputedStyle(main);
		const column = rect(main);
		const start = column.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
		const end = column.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
		const [fromBox, toBox] = [from(), to()].map((field) => rect(field.element().parentElement!));
		expect(toBox.top, `${at}: To's top, against From's bottom`).toBeGreaterThanOrEqual(
			fromBox.bottom - 0.5
		);
		for (const [name, box] of [
			['From', fromBox],
			['To', toBox]
		] as const) {
			near(box.left, start, `${at}: ${name}'s start at the column's content start`, 0.5);
			near(box.right, end, `${at}: ${name}'s end at the column's content end`, 0.5);
		}
		picker.unmount();
	}
});

/** The gallery's "Range in minutes" presets, by label; the first key is `''`. */
const recentPresets = ['Any time', 'Last hour', 'Last 24 hours', 'Last 7 days', 'Last 30 days'].map(
	(label, index) => ({ key: ['', '1h', '24h', '7d', '30d'][index], label })
);

/** Sets the viewport to 390 by 844, the compact layout; each test starts at 1280 by 800. */
const compactViewport = () => page.viewport(390, 844);

/** The id of the option named `name`. */
const optionId = (name: string) => option(name).element().id;

test('below 600px the trigger opens the presets as a listbox with focus left on it, and from 600px as the dialog', async () => {
	await compactViewport();
	const compact = await render(DatePickerHarness, {
		kind: 'range',
		range: { preset: '7d' },
		presets: recentPresets
	});
	await expect.element(rangeTrigger()).toHaveAttribute('aria-haspopup', 'listbox');
	await rangeTrigger().click();
	await expect.element(presetList()).toBeVisible();
	expect(
		page
			.getByRole('option')
			.elements()
			.map((node) => node.textContent?.trim())
	).toEqual([...recentPresets.map((preset) => preset.label), 'Custom']);
	await expect.element(option('Last 7 days')).toHaveAttribute('aria-selected', 'true');
	await expect
		.element(rangeTrigger())
		.toHaveAttribute('aria-activedescendant', optionId('Last 7 days'));
	await expect.element(rangeTrigger()).toHaveFocus();
	compact.unmount();

	await page.viewport(700, 900);
	await render(DatePickerHarness, {
		kind: 'range',
		range: { preset: '7d' },
		presets: recentPresets
	});
	await expect.element(rangeTrigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await expect.element(button('Last 7 days')).toHaveAttribute('aria-pressed', 'true');
});

test('below 600px the keys on the trigger move the highlight through the list without wrapping, and Enter or Space commits it', async () => {
	await compactViewport();
	const onValueChange = vi.fn();
	await render(DatePickerHarness, {
		kind: 'range',
		range: { preset: '' },
		presets: recentPresets,
		onValueChange
	});
	focus(rangeTrigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(presetList()).toBeVisible();
	const highlighted = async (name: string, after: string) => {
		await expect
			.element(rangeTrigger(), { message: after })
			.toHaveAttribute('aria-activedescendant', optionId(name));
		await expect.element(option(name), { message: after }).toHaveAttribute('data-highlighted', '');
	};
	await highlighted('Any time', 'on open');
	await userEvent.keyboard('{ArrowUp}');
	await highlighted('Any time', 'Up at the first');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Last hour', 'Down');
	await userEvent.keyboard('{End}');
	await highlighted('Custom', 'End');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Custom', 'Down at the last');
	await userEvent.keyboard('{Home}{ArrowDown}');
	await highlighted('Last hour', 'Home, then Down');
	await userEvent.keyboard(' ');
	// Two frames on, a click from the Space's keyup would have opened the panel again.
	await frames(2);
	expect(rangeTrigger().element().getAttribute('aria-expanded'), 'after Space').toBe('false');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ preset: '1h' });
	await expect.element(rangeTrigger(), { message: 'Space' }).toHaveFocus();

	await userEvent.keyboard('{Enter}');
	await highlighted('Last hour', 'open again');
	await userEvent.keyboard('l');
	await highlighted('Last 24 hours', 'typing l');
	await userEvent.keyboard('{Enter}');
	await expect
		.element(rangeTrigger(), { message: 'Enter' })
		.toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenLastCalledWith({ preset: '24h' });
	expect(onValueChange).toHaveBeenCalledTimes(2);
	await expect.element(output()).toHaveTextContent('{"preset":"24h"}');
	await expect.element(rangeTrigger(), { message: 'Enter' }).toHaveFocus();
});

test('below 600px a click on an option commits it and closes the panel, and on the checked option closes it with no change', async () => {
	await compactViewport();
	const onValueChange = vi.fn();
	await render(DatePickerHarness, {
		kind: 'range',
		range: { preset: '' },
		presets: recentPresets,
		onValueChange
	});
	await rangeTrigger().click();
	await option('Last 7 days').click();
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ preset: '7d' });
	await expect.element(rangeTrigger()).toHaveFocus();

	await rangeTrigger().click();
	await option('Last 7 days').click();
	await expect.element(rangeTrigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onValueChange).toHaveBeenCalledTimes(1);
});

test('below 600px Custom turns the same panel into the dialog with the custom section, focus on the calendar, by key and by click', async () => {
	await compactViewport();
	for (const input of ['key', 'click'] as const) {
		const picker = await render(DatePickerHarness, {
			kind: 'range',
			range: { preset: '' },
			presets: recentPresets
		});
		focus(rangeTrigger());
		await userEvent.keyboard('{Enter}');
		await expect.element(presetList()).toBeVisible();
		const listPanel = presetList().element();
		if (input === 'key') await userEvent.keyboard('{End}{Enter}');
		else await option('Custom').click();
		await expect.element(rangePanel(), { message: input }).toBeVisible();
		expect(rangePanel().element() === listPanel, `${input}: the same panel`).toBe(true);
		await expect
			.element(rangeTrigger(), { message: input })
			.toHaveAttribute('aria-haspopup', 'dialog');
		expect(
			rangeTrigger().element().hasAttribute('aria-activedescendant'),
			`${input}: aria-activedescendant`
		).toBe(false);
		await expect.poll(focusedDay, { message: `${input}: the focused day` }).not.toBeNull();
		const calendar = rangePanel().element().querySelector('[data-slot="range-calendar"]');
		expect(calendar?.contains(document.activeElement), `${input}: focus in the calendar`).toBe(
			true
		);
		for (const part of [
			rangePanel().getByRole('grid'),
			from(),
			to(),
			rangePanel().getByText(/^Times in /),
			button('Apply')
		]) {
			await expect.element(part, { message: input }).toBeVisible();
		}
		picker.unmount();
	}
});

test("below 600px the list is the trigger's width within the room, and the custom section as wide as the list it grows from", async () => {
	await compactViewport();
	const full = await render(DatePickerHarness, {
		kind: 'range',
		range: { preset: '' },
		presets: recentPresets
	});
	// The harness trigger fills the 390px viewport, wider than the room the panel has.
	await rangeTrigger().click();
	await expect.element(presetList()).toBeVisible();
	await frames(2);
	await settle(presetList().element());
	const room = innerWidth - 16;
	expect(rect(rangeTrigger().element()).width, "the trigger's width").toBeGreaterThan(room + 0.5);
	near(rect(presetList().element()).width, room, "the list's width, against the room", 0.5);
	full.unmount();

	await render(DatePickerHarness, { kind: 'range', range: { preset: '' }, presets: recentPresets });
	// Wider than a Popover's 336px cap and narrower than the 374px the panel may take at 390.
	(rangeTrigger().element() as HTMLElement).style.inlineSize = '360px';
	await rangeTrigger().click();
	await expect.element(presetList()).toBeVisible();
	const panel = presetList().element();
	await frames(2);
	await settle(panel);
	const listWidth = rect(panel).width;
	near(listWidth, 360, "the list's width, against the trigger's", 0.5);
	await option('Custom').click();
	await expect.element(rangePanel()).toBeVisible();
	await frames(2);
	await settle(rangePanel().element());
	near(
		rect(rangePanel().element()).width,
		listWidth,
		"the custom section's width, against the list's",
		0.5
	);
});

test('below 600px the list sits 4px under the trigger, its rows 28px high with 4px around them', async () => {
	for (const [viewportWidth, viewportHeight] of [
		[390, 844],
		[320, 568]
	] as const) {
		await page.viewport(viewportWidth, viewportHeight);
		const picker = await render(DatePickerHarness, {
			kind: 'range',
			range: { preset: '' },
			presets: recentPresets
		});
		await rangeTrigger().click();
		await expect.element(presetList()).toBeVisible();
		const list = presetList().element();
		await frames(2);
		await settle(list);
		const at = `at ${viewportWidth}`;
		const box = rect(list);
		const rows = [...list.querySelectorAll('[role="option"]')].map(rect);
		near(
			box.top - rect(rangeTrigger().element()).bottom,
			4,
			`${at}: the list under the trigger`,
			0.5
		);
		near(rows[0].top - box.top, 4, `${at}: the first row from the list's top`, 0.5);
		near(rows[0].left - box.left, 4, `${at}: the rows from the list's start`, 0.5);
		near(box.right - rows[0].right, 4, `${at}: the rows from the list's end`, 0.5);
		near(
			box.bottom - rows[rows.length - 1].bottom,
			4,
			`${at}: the last row from the list's bottom`,
			0.5
		);
		for (const row of rows) near(row.height, 28, `${at}: a row's height`, 0.5);
		picker.unmount();
	}
});

test.each([
	{
		picker: 'range',
		props: { kind: 'range' as const, range: { preset: '' }, presets: recentPresets },
		trigger: rangeTrigger,
		first: 'Any time',
		next: 'Last hour'
	},
	{
		picker: 'day',
		props: { value: { preset: '30' } },
		trigger: dateTrigger,
		first: '30 days',
		next: '90 days'
	}
])(
	'below 600px a press on the list outside its options leaves focus on the trigger, and its keys still move the highlight: $picker picker',
	async ({ props, trigger, first, next }) => {
		await compactViewport();
		await render(DatePickerHarness, props);
		await trigger().click();
		await expect.element(presetList()).toBeVisible();
		await frames(2);
		await settle(presetList().element());
		await expect.element(option(first)).toHaveAttribute('data-highlighted', '');
		// 2px under the list's top edge: inside the body's 4px padding, above the first option.
		const { width } = rect(presetList().element());
		await userEvent.click(presetList(), { position: { x: width / 2, y: 2 } });
		await expect.element(presetList(), { message: 'after the press' }).toBeVisible();
		await userEvent.keyboard('{ArrowDown}');
		await expect
			.element(trigger(), { message: 'Down after the press' })
			.toHaveAttribute('aria-activedescendant', optionId(next));
		await expect.element(trigger(), { message: 'after the press' }).toHaveFocus();
	}
);

test('below 600px Escape closes the list with focus on the trigger, and focus leaving the trigger closes it', async () => {
	await compactViewport();
	await render(DatePickerHarness, { kind: 'range', range: { preset: '' }, presets: recentPresets });
	focus(rangeTrigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(presetList()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect
		.element(rangeTrigger(), { message: 'Escape' })
		.toHaveAttribute('aria-expanded', 'false');
	await expect.element(rangeTrigger(), { message: 'Escape' }).toHaveFocus();

	await userEvent.keyboard('{Enter}');
	await expect.element(presetList()).toBeVisible();
	await userEvent.tab({ shift: true });
	await expect.element(page.getByRole('textbox', { name: 'Start' })).toHaveFocus();
	await expect
		.element(rangeTrigger(), { message: 'Shift+Tab' })
		.toHaveAttribute('aria-expanded', 'false');
});

test('below 600px the day picker lists its presets and a last Custom, which shows the calendar in the same panel', async () => {
	await compactViewport();
	await render(DatePickerHarness, { value: { preset: '30' } });
	await dateTrigger().click();
	await expect.element(presetList()).toBeVisible();
	expect(
		page
			.getByRole('option')
			.elements()
			.map((node) => node.textContent?.trim())
	).toEqual(['30 days', '90 days', '365 days', 'Custom']);
	const listPanel = presetList().element();
	await option('Custom').click();
	await expect.element(datePanel()).toBeVisible();
	expect(datePanel().element() === listPanel, 'the same panel').toBe(true);
	await expect.poll(focusedDay, { message: 'the focused day' }).not.toBeNull();
});

test('below 600px the panel opens on the list whatever the value, with Custom checked for a range or a day, and Custom fills the section or the calendar from the value', async () => {
	await compactViewport();
	const checked = () =>
		page
			.getByRole('option')
			.elements()
			.filter((node) => node.getAttribute('aria-selected') === 'true')
			.map((node) => node.textContent?.trim());

	const range = await render(DatePickerHarness, {
		kind: 'range',
		range: { start: Date.parse('2026-11-03T14:00:00Z'), end: null },
		presets: recentPresets
	});
	await rangeTrigger().click();
	await expect.element(presetList(), { message: 'a range' }).toBeVisible();
	expect(checked(), 'a range').toEqual(['Custom']);
	await option('Custom').click();
	await expect.element(rangePanel()).toBeVisible();
	// The start's day in the browser's zone, as YYYY-MM-DD.
	const startDay = new Intl.DateTimeFormat('en-CA').format(Date.parse('2026-11-03T14:00:00Z'));
	await expect.poll(selectedDays, { message: 'the range from the value' }).toEqual([startDay]);
	range.unmount();

	const dated = await render(DatePickerHarness, { value: { day: '2026-11-20' } });
	await dateTrigger().click();
	await expect.element(presetList(), { message: 'a day' }).toBeVisible();
	expect(checked(), 'a day').toEqual(['Custom']);
	await option('Custom').click();
	await expect.element(datePanel()).toBeVisible();
	await expect.poll(focusedDay, { message: 'the calendar on the value' }).toBe('2026-11-20');
	dated.unmount();

	for (const value of [undefined, { preset: 'none of these' }]) {
		const name = value ? 'a key no preset has' : 'no value';
		const picker = await render(DatePickerHarness, {
			kind: 'range',
			range: value,
			presets: recentPresets
		});
		await rangeTrigger().click();
		await expect.element(presetList(), { message: name }).toBeVisible();
		expect(checked(), name).toEqual([]);
		await expect
			.element(rangeTrigger(), { message: name })
			.toHaveAttribute('aria-activedescendant', optionId('Any time'));
		picker.unmount();
	}

	await render(DatePickerHarness, {
		kind: 'range',
		range: { start: Date.parse('2026-11-03T14:00:00Z'), end: null },
		presets: []
	});
	await rangeTrigger().click();
	await expect.element(rangePanel(), { message: 'no presets' }).toBeVisible();
	expect(presetList().query(), 'no presets: the list').toBeNull();
});
