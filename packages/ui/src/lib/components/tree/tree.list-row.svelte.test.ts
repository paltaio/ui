import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resolve } from '../style.test.utils.js';
import { part } from './tree.test.utils.js';
import TreeListRowHarness from './TreeListRowHarness.test.svelte';

test('the selected row lifts the content meta to the secondary color, and a disabled row grays it', async () => {
	await render(TreeListRowHarness);
	const selected = part('Build', 'list-row-meta');
	const disabled = part('Deploy', 'list-row-meta');

	expect(getComputedStyle(selected).color).toBe(
		resolve('var(--palta-color-content-secondary)', selected)
	);
	expect(getComputedStyle(disabled).color).toBe(
		resolve('var(--palta-color-content-disabled)', disabled)
	);
});
