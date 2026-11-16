import { expect, test } from 'vitest';
import { RangeDraft } from './range-draft.svelte.js';

test('a draft built from a range in a zone whose offset has seconds keeps its days', () => {
	// GMT-00:44:30 in 1970: wall-clock minutes start at 30 seconds past a UTC minute.
	const zone = 'Africa/Monrovia';
	const start = Date.parse('1970-06-15T00:44:30Z');
	const end = Date.parse('1970-06-16T00:44:30Z');
	const draft = new RangeDraft('minute', zone);
	draft.build({ start, end });
	expect(draft.days).toEqual({ start: '1970-06-15', end: '1970-06-15' });
});

test('in minute steps an untouched From on a day that starts part way through a minute names the start of the day', () => {
	// Africa/Monrovia skips 1972-01-07 00:00:00 to 00:44:29; the day starts at 00:44:30 wall time.
	const draft = new RangeDraft('minute', 'Africa/Monrovia');
	draft.setDays({ start: '1972-01-07', end: '1972-01-07' });
	expect(draft.from.value).toBe(Date.parse('1972-01-07T00:44:30Z'));
});

test('in minute steps a To built from an end just after an offset change part way through a minute holds that change', () => {
	// Africa/Monrovia goes from GMT-00:44:30 to GMT at 1972-01-07T00:44:30Z, 00:44:30 wall time,
	// so the minute before an end of 00:45:00Z starts at the change.
	const draft = new RangeDraft('minute', 'Africa/Monrovia');
	draft.build({
		start: Date.parse('1972-01-06T12:00:00Z'),
		end: Date.parse('1972-01-07T00:45:00Z')
	});
	expect(draft.to.value).toBe(Date.parse('1972-01-07T00:44:30Z'));
});

test('in minute steps a range whose last minute is short ends at the end of that minute', () => {
	// Africa/Bissau goes from 1911-12-31 23:57:39 to 1912-01-01 00:00 at 1912-01-01T01:00:00Z, so
	// the last minute of 1911-12-31, 23:57, lasts 40 seconds.
	const draft = new RangeDraft('minute', 'Africa/Bissau');
	draft.setDays({ start: '1911-12-31', end: '1911-12-31' });
	expect(draft.end).toBe(Date.parse('1912-01-01T01:00:00Z'));
});

test('in minute steps a repeated time typed again takes its earlier instant, also after the later one was checked', () => {
	const draft = new RangeDraft('minute', 'America/New_York');
	draft.setDays({ start: '2026-11-01', end: '2026-11-01' });
	draft.from.setClock('01:30');
	draft.from.setOffset(Date.parse('2026-11-01T06:30:00Z'));
	draft.from.setClock('02:00');
	draft.from.setClock('01:30');
	expect(draft.from.value).toBe(Date.parse('2026-11-01T05:30:00Z'));
});

test('in hour steps a draft built from a start before the first step of its day takes that day', () => {
	// 00:15 on 2026-11-03 at +05:30, before that day's first UTC hour step, 00:30.
	const draft = new RangeDraft('hour', 'Asia/Kolkata');
	draft.build({ start: Date.parse('2026-11-02T18:45:00Z'), end: null });
	expect(draft.days?.start).toBe('2026-11-03');
});

test('in hour steps a draft built from a start off the UTC hour keeps the first step of its day', () => {
	const draft = new RangeDraft('hour', 'UTC');
	draft.build({ start: Date.parse('2026-11-03T10:15:00Z'), end: null });
	expect(draft.from.value).toBe(Date.parse('2026-11-03T00:00:00Z'));
});

test('in hour steps a draft built from an end whose hour starts the day before the start day ends on the start day', () => {
	// 00:15 to 00:20 on 2026-11-03 at +05:30; the UTC hour of the end starts at 23:30 on 2026-11-02.
	const draft = new RangeDraft('hour', 'Asia/Kolkata');
	draft.build({
		start: Date.parse('2026-11-02T18:45:00Z'),
		end: Date.parse('2026-11-02T18:50:00Z')
	});
	expect(draft.days).toEqual({ start: draft.days?.start, end: draft.days?.start });
	expect(draft.to.steps).toContain(draft.to.value);
});

test('in minute steps on a day whose last hour repeats, an untouched To takes the later 23:59', () => {
	// 2026-04-04 in America/Santiago ends at 24:00 GMT-3, which turns back to 23:00 GMT-4.
	const draft = new RangeDraft('minute', 'America/Santiago');
	draft.setDays({ start: '2026-04-04', end: '2026-04-04' });
	// Precondition: the day repeats 23:59.
	expect(draft.to.instants).toEqual([
		Date.parse('2026-04-05T02:59:00Z'),
		Date.parse('2026-04-05T03:59:00Z')
	]);
	expect(draft.to.value).toBe(Date.parse('2026-04-05T03:59:00Z'));
});

test('in minute steps on a day whose first hour repeats, an untouched From takes the earlier midnight', () => {
	// 2026-11-01 in America/Havana turns back from 01:00 GMT-4 to 00:00 GMT-5.
	const draft = new RangeDraft('minute', 'America/Havana');
	draft.setDays({ start: '2026-11-01', end: '2026-11-01' });
	expect(draft.from.value).toBe(Date.parse('2026-11-01T04:00:00Z'));
});

test('in hour steps on a +5:30 day, an untouched To ends the range at the end of the last UTC hour step of the day', () => {
	// 2026-11-03 in Asia/Kolkata: its last UTC hour step starts at 23:30, 18:00Z.
	const draft = new RangeDraft('hour', 'Asia/Kolkata');
	draft.setDays({ start: '2026-11-03', end: '2026-11-03' });
	expect(draft.end).toBe(Date.parse('2026-11-03T19:00:00Z'));
});

test('in hour steps on a +5:30 day, a draft built from a range of whole days gives the same range back', () => {
	// 2026-11-04 in Asia/Kolkata, from its first UTC hour step, 00:30, to the end of its last step,
	// which starts at 23:30.
	const range = {
		start: Date.parse('2026-11-03T19:00:00Z'),
		end: Date.parse('2026-11-04T19:00:00Z')
	};
	const draft = new RangeDraft('hour', 'Asia/Kolkata');
	draft.build(range);
	expect({ start: draft.from.value, end: draft.end }).toEqual(range);
});
