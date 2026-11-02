import { modifiers } from '@palta/tokens/appearance';
import axe from 'axe-core';
import type { Component } from 'svelte';
import { expect } from 'vitest';
import { render } from 'vitest-browser-svelte';

/**
 * Renders `component` in each theme, once per set of props in `cases`, and expects axe to find no
 * violations in it. `prepare` runs after each render and brings the component to the state under
 * test. With `contrast`, axe must also have measured every color contrast it checked.
 */
export async function expectNoAxe<Props extends { theme?: string }>(
	component: Component<Props>,
	cases: Partial<Props>[] = [{}],
	{ contrast = false, prepare }: { contrast?: boolean; prepare?: () => unknown } = {}
) {
	for (const theme of modifiers.theme.contexts) {
		for (const props of cases) {
			const { container, unmount } = await render(component, { ...props, theme } as Props);
			await prepare?.();
			const results = await axe.run(container);

			expect(results.violations, theme).toEqual([]);
			if (contrast)
				expect(
					results.incomplete.filter((rule) => rule.id === 'color-contrast'),
					theme
				).toEqual([]);
			await unmount();
		}
	}
}
