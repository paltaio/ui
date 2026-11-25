import type { ComponentProps } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { formatDay } from '../../format/day.js';
import { formatElapsed } from '../../format/elapsed.js';
import TimeHarness from './TimeHarness.test.svelte';

const minute = 60_000;
const now = Date.UTC(2026, 9, 23, 12);

const time = () => document.querySelector('time');
const button = () => document.querySelector('button');

/** The exact time as the card should read it, built with `Intl` so it follows the engine's data. */
const exact = (value: number, timeZone: string) =>
	new Intl.DateTimeFormat('en', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		second: '2-digit',
		timeZoneName: 'short',
		timeZone
	}).format(value);
const relative = (
	value: number,
	unit: Intl.RelativeTimeFormatUnit,
	style: Intl.RelativeTimeFormatStyle = 'narrow'
) => new Intl.RelativeTimeFormat('en', { style, numeric: 'auto' }).format(value, unit);

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

test('a relative time reads against the now of its Config and changes only when now does', async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const value = now - 2 * minute;
	const { rerender } = await render(TimeHarness, { value, relative: true, now });

	expect(time()?.getAttribute('datetime')).toBe(new Date(value).toISOString());
	expect(time()?.textContent).toBe(relative(-2, 'minute'));

	await rerender({ value, relative: true, now: now + minute });
	expect(time()?.textContent).toBe(relative(-3, 'minute'));
	expect(vi.getTimerCount()).toBe(0);
	expect(warn).not.toHaveBeenCalled();
});

test('without a now in its Config, a relative time, a running span and a day label read against the time they render and warn', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { unmount } = await render(TimeHarness, { value: Date.now() - 5 * minute, relative: true });

	expect(time()?.textContent).toBe(relative(-5, 'minute'));
	expect(warn).toHaveBeenCalledOnce();
	expect(warn.mock.calls[0][0]).toContain('now');
	unmount();

	const others: ComponentProps<typeof TimeHarness>[] = [
		{ start: Date.now() - 5 * minute },
		{ value: Date.now(), day: true }
	];
	for (const props of others) {
		warn.mockClear();
		const { unmount } = await render(TimeHarness, props);
		expect(warn, JSON.stringify(props)).toHaveBeenCalledOnce();
		expect(warn.mock.calls[0][0]).toContain('now');
		unmount();
	}
});

test('unitDisplay names the units, and style is the inline style of the element', async () => {
	await render(TimeHarness, {
		value: now - 2 * minute,
		relative: true,
		now,
		unitDisplay: 'long',
		style: 'opacity: 0.6'
	});
	expect(time()?.textContent).toBe(relative(-2, 'minute', 'long'));
	expect(time()?.style.opacity).toBe('0.6');
});

test('an absolute time reads in its timeZone', async () => {
	const timeZone = 'Pacific/Kiritimati';
	const format = (options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', ...options }).format(now);
	expect(format({ timeZone })).not.toBe(format({}));

	await render(TimeHarness, { value: now, timeZone });
	expect(time()?.textContent).toBe(format({ timeZone }));
});

test('a now outside the Date range renders no time element', async () => {
	await render(TimeHarness, { value: now, relative: true, now: 1e16 });
	expect(time()).toBeNull();
});

test('a relative time is a button that opens a card, which describes it, with the exact date, time to the second and time zone', async () => {
	const timeZone = 'America/Santiago';
	const value = now - 2 * minute - 5_000;
	await render(TimeHarness, { value, relative: true, now, timeZone });

	const trigger = page.getByRole('button', { name: relative(-2, 'minute'), exact: true });
	await expect.element(trigger).toHaveAttribute('data-slot', 'hover-card-trigger');
	const node = time();
	expect(node && trigger.element().contains(node)).toBe(true);
	expect(node?.getAttribute('data-slot')).toBe('time');
	expect(node?.getAttribute('datetime')).toBe(new Date(value).toISOString());
	expect(node?.hasAttribute('title')).toBe(false);

	await trigger.click();
	await expect.element(page.getByRole('dialog')).toBeVisible();
	await expect.element(trigger).toHaveAccessibleDescription(exact(value, timeZone));
});

test('an absolute time also has the card, in the time zone of its format, and exact={false} renders the time alone', async () => {
	const timeZone = 'Pacific/Kiritimati';
	expect(exact(now, timeZone)).not.toBe(
		exact(now, Intl.DateTimeFormat().resolvedOptions().timeZone)
	);
	const format: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', timeZone };
	const { rerender } = await render(TimeHarness, { value: now, format });
	const trigger = page.getByRole('button');
	await expect.element(trigger).toHaveAttribute('data-slot', 'hover-card-trigger');
	await trigger.click();
	await expect.element(trigger).toHaveAccessibleDescription(exact(now, timeZone));

	await rerender({ value: now, format, exact: false });
	expect(time()).not.toBeNull();
	expect(button()).toBeNull();
});

test('a time with a card leaves no space between its text and the text after it', async () => {
	await render(TimeHarness, { value: now + 5 * minute, relative: true, now, sentence: true });
	expect(button()).not.toBeNull();
	expect(page.getByTestId('sentence').element().textContent).toBe(
		`Starts ${relative(5, 'minute')}.`
	);
});

test('in development a time with a card inside a link warns once to pass exact={false}', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const nested = () =>
		warn.mock.calls.filter(([message]) => String(message).includes('exact={false}'));
	const value = now - 2 * minute;
	const { rerender, unmount } = await render(TimeHarness, {
		value,
		relative: true,
		now,
		link: true
	});
	await rerender({ value, relative: true, now: now + minute, link: true });
	expect(nested()).toHaveLength(1);
	unmount();

	warn.mockClear();
	await render(TimeHarness, { value, relative: true, now, link: true, exact: false });
	expect(warn).not.toHaveBeenCalled();
});

test('a span with an end reads the time between them, with a duration string as its datetime', async () => {
	const start = now - 3 * 86_400_000;
	const cases: [ms: number, datetime: string][] = [
		[252_000, 'PT4M12S'],
		[252_999, 'PT4M12S'],
		[187_200_000, 'P2DT4H'],
		[86_400_000, 'P1D'],
		[0, 'PT0S']
	];

	const { rerender } = await render(TimeHarness, { start, end: start });
	for (const [ms, datetime] of cases) {
		await rerender({ start, end: start + ms });
		expect(time()?.textContent, `${ms} ms`).toBe(formatElapsed(ms, 'en'));
		expect(time()?.getAttribute('datetime'), `${ms} ms`).toBe(datetime);
	}
	expect(button()).toBeNull();
});

test('a span with no end runs to the now of its Config, changes only when now does and is never focusable or live', async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
	const start = now - 252_000;
	const { rerender } = await render(TimeHarness, { start, now });

	expect(time()?.textContent).toBe(formatElapsed(252_000, 'en'));
	expect(time()?.getAttribute('datetime')).toBe('PT4M12S');
	for (const name of ['aria-live', 'role', 'tabindex']) {
		expect(time()?.hasAttribute(name), name).toBe(false);
	}

	await rerender({ start, now: now + 1_000 });
	expect(time()?.textContent).toBe(formatElapsed(253_000, 'en'));
	expect(time()?.getAttribute('datetime')).toBe('PT4M13S');
	expect(vi.getTimerCount()).toBe(0);

	await rerender({ start, now: start - 5_000 });
	expect(time()?.textContent).toBe(formatElapsed(0, 'en'));
	expect(time()?.getAttribute('datetime')).toBe('PT0S');
});

test('a day label reads the calendar day in its time zone and changes when now passes midnight there', async () => {
	const timeZone = 'America/Santiago';
	// 22:30 on Nov 17 in Santiago, which is 01:30 UTC on Nov 18.
	const value = Date.UTC(2026, 10, 18, 1, 30);
	const evening = Date.UTC(2026, 10, 18, 2);
	const pastMidnight = Date.UTC(2026, 10, 18, 3, 30);
	const today = formatDay(value, evening, 'en', { timeZone });
	const yesterday = formatDay(value, pastMidnight, 'en', { timeZone });
	expect(today).not.toBe(yesterday);

	const { rerender } = await render(TimeHarness, { value, day: true, timeZone, now: evening });
	expect(time()?.textContent).toBe(today);
	expect(time()?.getAttribute('datetime')).toBe('2026-11-17');
	expect(button()).toBeNull();

	await rerender({ value, day: true, timeZone, now: pastMidnight });
	expect(time()?.textContent).toBe(yesterday);
});

test('every time has tabular figures and stays on one line, and a class outside any layer turns the figures off', async () => {
	const shapes: ComponentProps<typeof TimeHarness>[] = [
		{ value: now - 2 * minute, relative: true, now },
		{ value: now, exact: false },
		{ start: now - 252_000, end: now },
		{ value: now, day: true, now }
	];
	for (const props of shapes) {
		const { unmount } = await render(TimeHarness, props);
		const node = time();
		if (!node) throw new Error(`no time for ${JSON.stringify(props)}`);
		const style = getComputedStyle(node);
		expect(style.fontVariantNumeric, JSON.stringify(props)).toBe('tabular-nums');
		expect(style.whiteSpace, JSON.stringify(props)).toBe('nowrap');
		unmount();
	}

	// Prepended, so a rule of Time's outside any layer would come after it and win.
	const sheet = document.createElement('style');
	sheet.textContent = '.proportional { font-variant-numeric: normal; }';
	document.head.prepend(sheet);
	onTestFinished(() => sheet.remove());
	await render(TimeHarness, { value: now, class: 'proportional' });
	const opted = time();
	if (!opted) throw new Error('no time');
	expect(getComputedStyle(opted).fontVariantNumeric).toBe('normal');
});
