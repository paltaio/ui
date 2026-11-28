import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parkMouse, start } from '../shared.test.utils.js';
import { forcedColors, line, lines } from '../style.test.utils.js';
import CalendarHarness from './CalendarHarness.test.svelte';
import { day, dayButton, focusedDay } from './calendar.test.utils.js';

const output = () => page.getByTestId('value');
const nextMonth = () => page.getByRole('button', { name: 'Next month', exact: true });
const title = () => document.querySelector('[data-slot="calendar-title"]')?.textContent?.trim();
const dayButtons = () => [
	...document.querySelectorAll<HTMLButtonElement>('[data-slot="calendar-day"]')
];
const tabStops = () =>
	dayButtons()
		.filter((button) => button.tabIndex === 0)
		.map((button) => button.dataset.day);

/** Focuses the grid's one tab stop, which must be `day`. */
async function focusStop(day: string) {
	expect(tabStops()).toEqual([day]);
	dayButton(day)!.focus();
	await expect.poll(focusedDay).toBe(day);
}

/** Presses `key` and waits for focus on the button of `day`. */
async function move(key: string, day: string) {
	await userEvent.keyboard(key);
	await expect.poll(focusedDay, { message: key }).toBe(day);
}

/** The day of instant `t` in the runner's own zone. */
function localDay(t: number) {
	const parts = new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(t);
	const part = (type: string) => parts.find((p) => p.type === type)?.value;
	return `${part('year')}-${part('month')}-${part('day')}`;
}

afterEach(parkMouse);

test('ArrowLeft moves by day, ArrowDown by week, Page Up and Down by month, clamped to the last day of a shorter month, and with Shift by year', async () => {
	await render(CalendarHarness, { value: '2026-01-31' });
	await focusStop('2026-01-31');
	await move('{ArrowLeft}', '2026-01-30');
	await move('{PageDown}', '2026-02-28');
	await move('{ArrowDown}', '2026-03-07');
	await move('{Shift>}{PageDown}{/Shift}', '2027-03-07');
	await move('{Shift>}{PageUp}{/Shift}', '2026-03-07');
	await move('{PageUp}', '2026-02-07');
});

test("Home and End move to the ends of the locale's week after the locale changes", async () => {
	const { rerender } = await render(CalendarHarness, { value: '2027-12-22' });
	await rerender({ locale: 'en-GB' });
	await focusStop('2027-12-22');
	// 2027-12-20 is a Monday.
	await move('{Home}', '2027-12-20');
	await move('{End}', '2027-12-26');
});

test('right to left, ArrowLeft moves to the next day and ArrowRight to the previous one', async () => {
	await render(CalendarHarness, { value: '2026-11-12', dir: 'rtl' });
	await focusStop('2026-11-12');
	await move('{ArrowLeft}', '2026-11-13');
	await move('{ArrowRight}', '2026-11-12');
});

test('keys stop at the limits, days past them are disabled, and a month button at its limit keeps focus and does nothing', async () => {
	const { rerender } = await render(CalendarHarness, {
		value: '2026-11-07',
		min: '2026-11-05',
		max: '2026-11-24'
	});
	expect(dayButton('2026-11-04')?.disabled).toBe(true);
	expect(dayButton('2026-11-25')?.disabled).toBe(true);
	await focusStop('2026-11-07');
	await move('{ArrowUp}', '2026-11-05');
	await move('{PageDown}', '2026-11-24');
	await expect.element(nextMonth()).toHaveAttribute('aria-disabled', 'true');

	await rerender({ max: '2026-12-24' });
	const next = nextMonth().element() as HTMLElement;
	next.focus();
	await userEvent.keyboard('{Enter}');
	await expect.poll(title).toBe('December 2026');
	await expect.element(nextMonth()).toHaveAttribute('tabindex', '-1');
	expect(document.activeElement).toBe(next);

	await userEvent.keyboard('{Enter}');
	expect(title()).toBe('December 2026');
});

test('a new min that still allows the tab stop leaves it where the keys moved it', async () => {
	const { rerender } = await render(CalendarHarness, { value: '2026-11-12' });
	await focusStop('2026-11-12');
	await move('{PageDown}', '2026-12-12');
	// With focus outside the calendar, a start set from outside would reset the tab stop; a new min sets no start.
	await start().click();
	await rerender({ min: '2026-11-15' });
	expect(tabStops()).toEqual(['2026-12-12']);
});

test('two months with min in 9999-12 render no day twice', async () => {
	await render(CalendarHarness, { kind: 'range', months: 2, min: '9999-12-05' });
	const days = dayButtons().map((button) => button.dataset.day);
	expect(days).toEqual([...new Set(days)]);
});

test('ArrowRight from the last day of the month focuses the first day of the next one', async () => {
	await render(CalendarHarness, { value: '2026-11-30' });
	await focusStop('2026-11-30');
	await move('{ArrowRight}', '2026-12-01');
});

test('keys stop at the last day, 9999-12-31', async () => {
	await render(CalendarHarness, { value: '9999-12-15' });
	await focusStop('9999-12-15');
	await move('{PageDown}', '9999-12-31');
	await userEvent.keyboard('{ArrowRight}');
	await expect.poll(focusedDay).toBe('9999-12-31');
});

test('End in the first week, which starts before 0001-01-01, goes to its last day', async () => {
	// 0001-01-01 is a Monday, so in en the week of 0001-01-03 runs from a Sunday that does not exist.
	await render(CalendarHarness, { value: '0001-01-03' });
	await focusStop('0001-01-03');
	await move('{End}', '0001-01-06');
});

test('with no value the tab stop is today from Config now, marked as the current date', async () => {
	// A year far from the real clock, so a today read from Date.now() fails the test.
	const now = Date.parse('2031-05-14T12:00:00Z');
	const today = localDay(now);
	await render(CalendarHarness, { now });
	expect(tabStops()).toEqual([today]);
	const marked = [...document.querySelectorAll('[data-slot="calendar-day"][aria-current="date"]')];
	expect(marked).toEqual([dayButton(today)]);
	expect(dayButton(today)?.closest('td')?.hasAttribute('data-today')).toBe(true);
});

test("the picked day's name ends with selected, and a value from outside calls nothing", async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(CalendarHarness, { value: '2026-11-12', onValueChange });
	await (await day('2026-11-18')).click();
	await expect.element(output()).toHaveTextContent('2026-11-18');
	expect(dayButton('2026-11-18')?.getAttribute('aria-label')).toMatch(/, selected$/);

	await rerender({ value: '2026-11-05' });
	await expect.element(output()).toHaveTextContent('2026-11-05');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('while a range has no end, keys move the preview, and a pick before the start becomes the start', async () => {
	await render(CalendarHarness, { kind: 'range' });
	await (await day('2026-11-03')).click();
	await expect.element(output()).toHaveTextContent('2026-11-03 - open');
	// The pointer leaves the grid, so only keys set the preview from here.
	await parkMouse();
	await focusStop('2026-11-03');
	await move('{ArrowRight}', '2026-11-04');
	await move('{ArrowRight}', '2026-11-05');
	const preview = () =>
		[...document.querySelectorAll('td[data-preview] [data-slot="calendar-day"]')].map((button) =>
			button.getAttribute('data-day')
		);
	await expect.poll(preview).toEqual(['2026-11-03', '2026-11-04', '2026-11-05']);

	await (await day('2026-11-01')).click();
	await expect.element(output()).toHaveTextContent('2026-11-01 - 2026-11-03');
});

test('outside days are empty cells with two months, and aria-hidden numbers with one', async () => {
	const outside = () => [...document.querySelectorAll('td[data-outside]')];
	const { unmount } = await render(CalendarHarness, { kind: 'range', months: 2 });
	expect(outside().length).toBeGreaterThan(0);
	for (const cell of outside()) expect(cell.textContent?.trim()).toBe('');
	unmount();

	await render(CalendarHarness, { kind: 'range', months: 1 });
	expect(outside().length).toBeGreaterThan(0);
	for (const cell of outside()) {
		const number = cell.querySelector('span[aria-hidden="true"]');
		expect(number?.textContent?.trim()).toMatch(/\S/);
	}
});

test('two months keep six rows of full height, a week of blank cells included', async () => {
	await render(CalendarHarness, { kind: 'range', months: 2 });
	// In en, November and December 2026 span five weeks each.
	await expect
		.element(page.getByRole('grid', { name: 'November 2026', exact: true }))
		.toBeVisible();
	const heights = [...document.querySelectorAll('[data-slot="calendar-grid"] tbody tr')].map(
		(row) => Math.round(row.getBoundingClientRect().height)
	);
	expect(heights).toEqual(Array(12).fill(heights[0]));
});

test("in ar-EG the day numbers are Intl's digits and the week starts with Saturday's narrow name", async () => {
	await render(CalendarHarness, { value: '2026-11-10', locale: 'ar-EG' });
	const utc = { calendar: 'gregory', timeZone: 'UTC' } as const;
	const digits = new Intl.DateTimeFormat('ar-EG', { ...utc, day: 'numeric' }).format(
		Date.UTC(2026, 10, 10)
	);
	// 2026-01-10 is a Saturday.
	const saturday = new Intl.DateTimeFormat('ar-EG', { ...utc, weekday: 'narrow' }).format(
		Date.UTC(2026, 0, 10)
	);
	expect(dayButton('2026-11-10')?.textContent?.trim()).toBe(digits);
	expect(document.querySelector('thead th')?.textContent?.trim()).toBe(saturday);
});

test('in ja the day number is the bare number', async () => {
	await render(CalendarHarness, { value: '2026-11-10', locale: 'ja' });
	expect(dayButton('2026-11-10')?.textContent?.trim()).toBe('10');
});

test('in forced colors a hovered day has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(CalendarHarness, { value: '2026-11-12' });
	const target = await day('2026-11-18');

	await userEvent.hover(target);
	expect(target.element().matches(':hover')).toBe(true);
	expect(lines(target.element())).toContainEqual(line(system('Highlight')));
});
