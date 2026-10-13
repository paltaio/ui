import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { settle } from '../style.test.utils.js';
import CheckboxHarness from './CheckboxHarness.test.svelte';
import { drawn, marks, node } from './checkbox.test.utils.js';

test('the check mark draws in, the tick then the stem, and out in reverse', async () => {
	await render(CheckboxHarness);

	node().click();
	const on = marks(node());
	expect(on['--palta-checkbox-tick'].delay).toBe(0);
	expect(on['--palta-checkbox-stem'].delay).toBeCloseTo(
		Number(on['--palta-checkbox-tick'].duration)
	);
	await settle(node());
	expect(drawn(node())).toEqual([1, 1, 0]);

	node().click();
	const off = marks(node());
	expect(off['--palta-checkbox-stem'].delay).toBe(0);
	expect(off['--palta-checkbox-tick'].delay).toBeCloseTo(
		Number(off['--palta-checkbox-stem'].duration)
	);
	await settle(node());
	expect(drawn(node())).toEqual([0, 0, 0]);
});
