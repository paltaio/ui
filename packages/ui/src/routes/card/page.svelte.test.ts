import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

test('every gallery example has no axe violations in every theme', async () => {
	onTestFinished(() => {
		delete document.documentElement.dataset.theme;
	});
	for (const theme of modifiers.theme.contexts) {
		// Set before the page renders: on a rendered page the new colors arrive through transitions,
		// and axe would measure them halfway.
		document.documentElement.dataset.theme = theme;
		const { container, unmount } = await render(Page);
		expect(container.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(0);

		expect((await axe.run(container)).violations, theme).toEqual([]);
		await unmount();
	}
});
