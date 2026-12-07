import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import type { Component } from 'svelte';
import { expect } from 'vitest';
import { render } from 'vitest-browser-svelte';

/**
 * Renders `component` in each theme, once per set of props in `cases`, and expects axe to find no
 * violations in it. `prepare` runs after each render and brings the component to the state under
 * test. With `contrast`, axe must also have measured every color contrast it checked, except for
 * text on a CSS gradient inside an element that matches `gradient`: axe cannot measure text on a
 * gradient, so a caller that passes it checks that text's contrast another way.
 */
export async function expectNoAxe<Props extends { theme?: string }>(
	component: Component<Props>,
	cases: Partial<Props>[] = [{}],
	{
		contrast = false,
		gradient,
		prepare
	}: { contrast?: boolean; gradient?: string; prepare?: () => unknown } = {}
) {
	const onGradient = (node: axe.NodeResult) =>
		gradient !== undefined &&
		node.element?.closest(gradient) != null &&
		node.any.some((check) => check.data?.messageKey === 'bgGradient');
	for (const theme of modifiers.theme.contexts) {
		for (const props of cases) {
			const { container, unmount } = await render(component, { ...props, theme } as Props);
			await prepare?.();
			const results = await axe.run(container, { elementRef: true });

			expect(results.violations, theme).toEqual([]);
			if (contrast) {
				const unmeasured = results.incomplete
					.filter((rule) => rule.id === 'color-contrast')
					.flatMap((rule) => rule.nodes)
					.filter((node) => !onGradient(node));
				expect(
					unmeasured.map((node) => node.html),
					theme
				).toEqual([]);
			}
			await unmount();
		}
	}
}
