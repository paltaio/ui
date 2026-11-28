import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { at, parkMouse } from '../shared.test.utils.js';
import {
	contrast,
	forcedColors,
	line,
	lines,
	luminance,
	resolve,
	settle
} from '../style.test.utils.js';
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

test('in forced colors a hovered Toggle that is off has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ToggleHarness);
	const node = toggle(/^Waiting on you/);

	await userEvent.hover(node);
	expect(node.element().matches(':hover')).toBe(true);
	expect(lines(node.element())).toContainEqual(line(system('Highlight')));
});

test('in forced colors a pressed Toggle held down with the pointer keeps Highlight with HighlightText and no shadow', async (context) => {
	const system = await forcedColors(context);
	await render(ToggleLooks);
	await parkMouse();
	onTestFinished(() => commands.mouse({ button: 'up' }));

	for (const name of ['Ghost on', 'Soft on']) {
		const node = toggle(name).element() as HTMLElement;
		await commands.mouse({ to: at(toggle(name)), button: 'down' });
		expect(node.matches(':active'), name).toBe(true);
		await settle(node);
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name}: fill`).toBe(system('Highlight'));
		expect.soft(style.color, `${name}: text`).toBe(system('HighlightText'));
		expect.soft(style.boxShadow, `${name}: shadow`).toBe('none');
		// Released away from the Toggle, so it stays pressed.
		await commands.mouse({ to: at(page.getByRole('textbox')), button: 'up' });
	}
});
