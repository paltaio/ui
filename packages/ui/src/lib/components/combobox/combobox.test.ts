import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import ComboboxHarness from './ComboboxHarness.test.svelte';

test('with items the server-rendered field shows the label of the value', () => {
	const { body } = render(ComboboxHarness, {
		props: { value: 'fra', items: [{ value: 'fra', label: 'Frankfurt' }] }
	});
	expect(body).toMatch(/<input[^>]*role="combobox"[^>]*value="Frankfurt"/);
});
