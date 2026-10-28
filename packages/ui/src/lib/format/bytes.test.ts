import { expect, test } from 'vitest';
import { formatBytes } from './bytes.js';

type Unit = 'byte' | 'kilobyte' | 'megabyte' | 'gigabyte';

const size = (value: number, unit: Unit, unitDisplay: 'long' | 'short' = 'short') =>
	new Intl.NumberFormat('en', {
		style: 'unit',
		unit,
		unitDisplay,
		maximumFractionDigits: 1
	}).format(value);

test('under 1000 bytes names the unit in full; from 1000 the smallest decimal unit that stays under 1000', () => {
	const cases: [bytes: number, text: string][] = [
		[512, size(512, 'byte', 'long')],
		[2048, size(2, 'kilobyte')],
		[999_949, size(999.9, 'kilobyte')],
		[999_950, size(1, 'megabyte')],
		[3_500_000_000, size(3.5, 'gigabyte')]
	];

	for (const [bytes, text] of cases) {
		expect(formatBytes(bytes, 'en'), `${bytes} bytes`).toBe(text);
	}
});
