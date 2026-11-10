import { modifiers } from '@paltaio/tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import PageInLayout from './PageInLayout.test.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/page-header') } }));

test('every header on the gallery page has no axe violations in every theme, and its title and description have measured contrast', async () => {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(1280, 900);

	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(PageInLayout, { theme });
		const headers = [...container.querySelectorAll('[data-slot="page-header"]')];
		expect(headers).not.toEqual([]);

		// The gallery repeats its breadcrumb landmarks across examples, which fails landmark-unique
		// on the whole page, so each header is checked on its own.
		for (const header of headers) {
			expect((await axe.run(header)).violations).toEqual([]);

			// Contrast is measured on the title and description only. axe cannot measure it over the
			// primary and danger gradients, so the Button tests cover buttons. The trail and status
			// badge are measured by their own components' axe tests, and the icon-only start button
			// has no text to measure.
			const include = [
				...header.querySelectorAll(
					'[data-slot="page-header-title"], [data-slot="page-header-description"]'
				)
			];
			const measured = await axe.run({ include }, { runOnly: ['color-contrast'] });
			expect(measured.incomplete).toEqual([]);
		}
		await unmount();
	}
});
