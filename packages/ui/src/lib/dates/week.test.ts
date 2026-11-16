import { expect, test } from 'vitest';
import { weekStart } from './week.js';

test('without week info, weekStart reads the fw keyword, then the region table', () => {
	// Not restored: the server project runs each file in its own process.
	const proto = Intl.Locale.prototype as Intl.Locale & Record<string, unknown>;
	for (const name of ['getWeekInfo', 'weekInfo']) delete proto[name];

	expect(weekStart('en')).toBe(0);
	// A region CLDR 48 weekData does not list takes its 001 default, Monday.
	expect(weekStart('fr-MA')).toBe(1);
	expect(weekStart('ar-EG')).toBe(6);
	expect(weekStart('en-US-u-fw-mon')).toBe(1);
	// A `u` in the private-use section starts no extension.
	expect(weekStart('en-GB-x-u-fw-sun')).toBe(1);
});
