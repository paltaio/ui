import { expect, test } from 'vitest';
import { monthGrid } from './days.js';

test('monthGrid holds 42 days from the last week start on or before the 1st', () => {
	const saturday = monthGrid('2026-11', 6);
	expect(saturday).toHaveLength(42);
	expect(saturday[0]).toBe('2026-10-31');
});
