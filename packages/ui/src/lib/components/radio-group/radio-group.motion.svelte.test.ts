import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resolve, settle } from '../style.test.utils.js';
import RadioGroupHarness from './RadioGroupHarness.test.svelte';
import { dot, input } from './radio-group.test.utils.js';

test('a checked radio has an action edge and dot, and the dot grows in', async () => {
	await render(RadioGroupHarness);
	const low = input('Low');

	low.click();
	expect(dot(low)).toHaveLength(1);
	await settle(low);
	const style = getComputedStyle(low);
	expect(style.backgroundSize).toBe('6px 6px');
	expect(style.color).toBe(resolve('var(--palta-color-action)', low));
	expect(style.borderTopColor).toBe(
		resolve('color-mix(in oklab, var(--palta-color-action) 32%, transparent)', low)
	);
	expect(style.borderTopLeftRadius).toBe('50%');
});
