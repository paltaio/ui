import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../../lib/components/shared.test.utils.js';
import Page from './+page.svelte';

test('the saved size of the persisted example is there from the first render, and stays', async () => {
	await render(Page, { data: { hostsSize: 31 }, params: {}, form: undefined });
	const handle = page.getByRole('separator', { name: 'Resize host details' }).element();
	const panel = document.getElementById(handle.getAttribute('aria-controls') ?? '');
	const group = handle.parentElement;
	if (!panel || !group) throw new Error('the persisted example has no panel');
	const share = () => (panel.getBoundingClientRect().width / group.clientWidth) * 100;

	expect(handle.getAttribute('aria-valuenow')).toBe('31');
	const first = share();
	expect(first).toBeCloseTo(31, 0);
	await frame();
	await frame();
	expect(share()).toBe(first);
});
