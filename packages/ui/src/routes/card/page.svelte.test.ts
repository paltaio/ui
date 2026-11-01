import axe from 'axe-core';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

test('every gallery example has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(Page);
		container.dataset.theme = theme;
		expect(container.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(0);

		expect((await axe.run(container)).violations, theme).toEqual([]);
		await unmount();
	}
});
