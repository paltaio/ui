import { flushSync } from 'svelte';
import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { day, dayButton, focusedDay, selectedDays } from '../calendar/calendar.test.utils.js';
import { focus, frames, parkMouse } from '../shared.test.utils.js';
import { settle } from '../style.test.utils.js';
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

/** Opens the range picker and shows its custom section. */
async function openCustom() {
	await rangeTrigger().click();
	await expect.element(rangePanel()).toBeVisible();
	await button('Custom').click();
	await expect.element(button('Custom')).toHaveAttribute('aria-pressed', 'true');
}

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
