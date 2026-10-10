import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import SelectHarness from './SelectHarness.test.svelte';

test('with items the server-rendered trigger shows the label of the value', () => {
	const { body } = render(SelectHarness, {
		props: { value: 'fra', items: [{ value: 'fra', label: 'Frankfurt' }] }
	});
	expect(body).toMatch(/data-slot="select-value"[^>]*>(<!--[^>]*-->)*Frankfurt</);
	expect(body).not.toContain('data-placeholder');
});
