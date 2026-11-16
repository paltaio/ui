import { expect, test } from 'vitest';
import { endOfDay, hourSteps, toInstant } from './zones.js';

const at = (iso: string) => Date.parse(iso);

test('toInstant takes the first of a repeated time', () => {
	expect(toInstant('2026-11-01', 60 + 30, 'America/New_York')).toBe(at('2026-11-01T05:30:00Z'));
});

test('hourSteps start at the first UTC hour of the day in a +5:45 zone', () => {
	// 00:45 local.
	expect(hourSteps('2026-11-03', 'Asia/Kathmandu')[0]).toBe(at('2026-11-02T19:00:00Z'));
});

test('endOfDay of the last day, 9999-12-31, is its last millisecond', () => {
	expect(endOfDay('9999-12-31', 'UTC')).toBe(at('9999-12-31T23:59:59.999Z'));
});

test('endOfDay is the last millisecond of a 25-hour day in the zone', () => {
	expect(endOfDay('2026-11-01', 'America/New_York')).toBe(at('2026-11-02T04:59:59.999Z'));
});
