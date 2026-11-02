import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { parkMouse } from '../shared.test.utils.js';
import { contrast, luminance, resolve, settle } from '../style.test.utils.js';
import ToggleHarness from './ToggleHarness.test.svelte';
import ToggleLooks from './ToggleLooks.test.svelte';

const toggle = (name: string | RegExp) => page.getByRole('button', { name, exact: true });

async function look(name: string) {
	const node = toggle(name).element();
	await settle(node);
	const style = getComputedStyle(node);
	return {
		background: style.backgroundColor,
		color: style.color,
		node
	};
}

test('a click switches pressed, which binds both ways and sets aria-pressed; onPressedChange reports clicks only', async () => {
	const onPressedChange = vi.fn();
	const { rerender } = await render(ToggleHarness, { onPressedChange });
	const filter = toggle(/^Waiting on you/);

	await expect.element(filter).toHaveAttribute('aria-pressed', 'false');
	await expect.element(filter).toHaveAttribute('data-slot', 'toggle');
	await expect.element(filter).toHaveClass('palta-toggle');
	await rerender({ pressed: true });
	await expect.element(filter).toHaveAttribute('aria-pressed', 'true');

	await filter.click();
	await expect.element(filter).toHaveAttribute('aria-pressed', 'false');
	await expect.element(page.getByTestId('pressed')).toHaveTextContent('false');
	await filter.click();
	await expect.element(page.getByTestId('pressed')).toHaveTextContent('true');
	expect(onPressedChange.mock.calls).toEqual([[false], [true]]);
});

test('an onclick that calls preventDefault keeps pressed as it was', async () => {
	const onPressedChange = vi.fn();
	await render(ToggleHarness, {
		onPressedChange,
		onclick: (event: MouseEvent) => event.preventDefault()
	});
	const filter = toggle(/^Waiting on you/);

	await filter.click();
	await expect.element(filter).toHaveAttribute('aria-pressed', 'false');
	await expect.element(page.getByTestId('pressed')).toHaveTextContent('false');
	expect(onPressedChange).not.toHaveBeenCalled();
});

test('pressed stands out from not pressed by its fill and its text in both variants, and keeps its fill when disabled', async () => {
	await render(ToggleLooks);
	await parkMouse();

	for (const [off, on] of [
		['Soft', 'Soft on'],
		['Ghost', 'Ghost on']
	]) {
		const a = await look(off);
		const b = await look(on);
		const fills = [luminance(b.node), luminance(a.node)] as const;
		expect(contrast(...fills), on).toBeGreaterThanOrEqual(1.35);
		// The text color over the page behind the Toggle, leaving out the Toggle's own fill.
		expect(luminance(b.node, b.color), on).toBeGreaterThan(luminance(a.node, a.color));
	}

	const disabledOn = await look('Disabled on');
	await expect.element(toggle('Disabled on')).toHaveAttribute('aria-pressed', 'true');
	expect(disabledOn.background).toBe((await look('Soft on')).background);
	expect(disabledOn.color).toBe(resolve('var(--palta-color-content-disabled)', disabledOn.node));
});

test('pressed and not, enabled and disabled, have no axe violations in every theme', async () => {
	await expectNoAxe(ToggleLooks);
});
