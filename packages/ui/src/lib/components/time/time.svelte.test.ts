import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TimeHarness from './TimeHarness.test.svelte';

const minute = 60_000;
const now = Date.UTC(2026, 9, 23, 12);

const time = () => document.querySelector('time');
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
	expect(time()?.title).toBe(
		new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(value)
	);
	expect(time()?.textContent).toBe(relative(-2, 'minute'));

	await rerender({ value, relative: true, now: now + minute });
	expect(time()?.textContent).toBe(relative(-3, 'minute'));
	expect(vi.getTimerCount()).toBe(0);
	expect(warn).not.toHaveBeenCalled();
});

test('without a now in its Config, a relative time reads against the time it renders and warns', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(TimeHarness, { value: Date.now() - 5 * minute, relative: true });

	expect(time()?.textContent).toBe(relative(-5, 'minute'));
	expect(warn).toHaveBeenCalledOnce();
	expect(warn.mock.calls[0][0]).toContain('now');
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
