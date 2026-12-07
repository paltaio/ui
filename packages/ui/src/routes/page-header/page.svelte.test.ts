import { modifiers } from '@paltaio/ui-tokens/appearance';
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
		// on the headers together, so that rule runs on each header on its own. It reads only roles
		// and names, which the theme does not change.
		if (theme === modifiers.theme.contexts[0]) {
			for (const header of headers) {
				const unique = await axe.run(header, { runOnly: ['landmark-unique'] });
				expect(unique.violations).toEqual([]);
			}
		}
		const results = await axe.run(
			{ include: headers },
			{ elementRef: true, rules: { 'landmark-unique': { enabled: false } } }
		);
		expect(results.violations).toEqual([]);

		// axe has to measure the contrast of the title and description. It cannot measure it over the
		// primary and danger gradients, so the Button tests cover buttons. The trail and status
		// badge are measured by their own components' axe tests, and the icon-only start button
		// has no text to measure.
		const text = headers.flatMap((header) => [
			...header.querySelectorAll(
				'[data-slot="page-header-title"], [data-slot="page-header-description"]'
			)
		]);
		const unmeasured = results.incomplete
			.filter((rule) => rule.id === 'color-contrast')
			.flatMap((rule) => rule.nodes.map((node) => node.element))
			.filter((element) => element !== undefined && text.some((part) => part.contains(element)));
		expect(unmeasured).toEqual([]);
		await unmount();
	}
});
