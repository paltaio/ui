import { expect, test } from 'vitest';
import { formatTime } from './time.js';

test('a value outside the Date range formats as an empty string', () => {
	expect(formatTime(1e16, 'en')).toBe('');
});
