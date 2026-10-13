import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve, settle } from '../style.test.utils.js';
import RadioGroupHarness from './RadioGroupHarness.test.svelte';
import RadioGroupItem from './RadioGroupItem.svelte';

const group = () => page.getByRole('radiogroup', { name: 'Effort' });
const radio = (name: string) => page.getByRole('radio', { name, exact: true });
const input = (name: string) => radio(name).element() as HTMLInputElement;
const value = () => page.getByTestId('value');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;

/** The dot transitions running on a radio. */
const dot = (element: Element) =>
	element
		.getAnimations()
		.filter(
			(animation) =>
				animation instanceof CSSTransition && animation.transitionProperty === 'background-size'
		);

test('a click on a radio or its label checks it, and value binds both ways', async () => {
	const { rerender } = await render(RadioGroupHarness);

	await radio('Low').click();
	await expect.element(radio('Low')).toBeChecked();
	await expect.element(value()).toHaveTextContent('low');
	await page.getByText('High', { exact: true }).click();
	await expect.element(radio('High')).toBeChecked();
	await expect.element(radio('Low')).not.toBeChecked();
	await expect.element(value()).toHaveTextContent('high');

	await rerender({ value: 'medium' });
	await expect.element(radio('Medium')).toBeChecked();
	await expect.element(radio('High')).not.toBeChecked();
	await rerender({ value: undefined });
	for (const name of ['Low', 'Medium', 'High']) await expect.element(radio(name)).not.toBeChecked();
});

test('Tab goes to the checked radio, and the arrow keys move and check, past a disabled one', async () => {
	await render(RadioGroupHarness, { value: 'medium' });

	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(radio('Medium')).toHaveFocus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(radio('High')).toHaveFocus();
	await expect.element(radio('High')).toBeChecked();
	await expect.element(value()).toHaveTextContent('high');
	await userEvent.keyboard('{ArrowUp}');
	await expect.element(radio('Medium')).toBeChecked();
	await userEvent.keyboard('{ArrowUp}');
	await expect.element(value()).toHaveTextContent('low');
	await userEvent.tab();
	await expect.element(radio('Default engine')).toHaveFocus();
});

test('the arrows go round from the last radio to the first and back, past a disabled one', async () => {
	await render(RadioGroupHarness, { value: 'high' });

	input('High').focus();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(radio('Low')).toHaveFocus();
	await expect.element(value()).toHaveTextContent('low');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(radio('High')).toHaveFocus();
	await expect.element(value()).toHaveTextContent('high');
	await userEvent.keyboard('{ArrowUp}');
	await expect.element(radio('Medium')).toBeChecked();
	await expect.element(radio('Max')).not.toBeChecked();
});

test('with none checked, Shift+Tab goes to the last radio, and Shift+Tab again leaves the group', async () => {
	await render(RadioGroupHarness);

	input('Default engine').focus();
	await userEvent.tab({ shift: true });
	await expect.element(radio('High')).toHaveFocus();
	await expect.element(radio('High')).not.toBeChecked();
	await userEvent.tab({ shift: true });
	await expect.element(page.getByRole('textbox', { name: 'Start' })).toHaveFocus();
	await expect.element(value()).toHaveTextContent('');
});

test('with none checked, Shift+Tab goes to the last radio when Shift goes up before Tab', async () => {
	await render(RadioGroupHarness);

	input('Default engine').focus();
	await userEvent.keyboard('{Shift>}{Tab>}{/Shift}{/Tab}');
	await expect.element(radio('High')).toHaveFocus();
	await expect.element(radio('High')).not.toBeChecked();
});

test('Space checks the focused radio when none is checked', async () => {
	await render(RadioGroupHarness);

	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(radio('Low')).toHaveFocus();
	await userEvent.keyboard(' ');
	await expect.element(radio('Low')).toBeChecked();
	await expect.element(value()).toHaveTextContent('low');
});

test('onValueChange reports only what the user does', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(RadioGroupHarness, { onValueChange });

	await rerender({ value: 'high' });
	await expect.element(radio('High')).toBeChecked();
	await radio('Low').click();
	await radio('Low').click();
	expect(onValueChange.mock.calls).toEqual([['low']]);
});

test('Field labels and describes the group, and marks it invalid and required', async () => {
	await render(RadioGroupHarness, {
		description: 'How long a run may take.',
		error: 'Pick an effort.',
		required: true
	});

	await expect.element(group()).toBeInTheDocument();
	await expect
		.element(group())
		.toHaveAccessibleDescription('How long a run may take. Pick an effort.');
	await expect.element(group()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(group()).toHaveAttribute('aria-required', 'true');
	await expect.element(radio('Low')).toBeRequired();
	expect(getComputedStyle(input('Low')).boxShadow).toContain(
		resolve('color-mix(in oklab, var(--palta-color-status-danger) 40%, transparent)', input('Low'))
	);
});

test('the radios share the name given, or one generated per group', async () => {
	await render(RadioGroupHarness);
	const engine = input('Default engine').name;

	expect(new Set(['Low', 'Medium', 'Max', 'High'].map((name) => input(name).name))).toEqual(
		new Set(['effort'])
	);
	expect(engine).toMatch(/^palta-radio-group-/);
	expect(input('Local engine').name).toBe(engine);
});

test('an item without children takes a label of its own through its id', async () => {
	await render(RadioGroupHarness);

	await page.getByText('Local engine').click();
	await expect.element(radio('Local engine')).toBeChecked();
	await expect.element(radio('Default engine')).not.toBeChecked();
});

test('the form submits the checked value, and a reset puts back the first value', async () => {
	await render(RadioGroupHarness, { value: 'medium' });

	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('effort=medium');
	await radio('Low').click();
	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('effort=medium, effort=low');

	form().reset();
	await expect.element(radio('Medium')).toBeChecked();
	await expect.element(radio('Low')).not.toBeChecked();
	await expect.element(value()).toHaveTextContent('medium');
	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('effort=medium, effort=low, effort=medium');
});

test('required blocks the submit while no radio is checked, and the browser focuses the first', async () => {
	await render(RadioGroupHarness, { required: true });

	await page.getByRole('textbox', { name: 'Start' }).click();
	form().requestSubmit();
	await expect.element(radio('Low')).toHaveFocus();
	expect(form().checkValidity()).toBe(false);
	expect(submitted().element().textContent).toBe('');

	await userEvent.keyboard(' ');
	await expect.element(value()).toHaveTextContent('low');
	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('effort=low');
});

test('a disabled item or group is not checked by a click, and has the disabled look', async () => {
	const { rerender } = await render(RadioGroupHarness, { value: 'low' });

	await expect.element(radio('Max')).toBeDisabled();
	input('Max').click();
	await expect.element(radio('Max')).not.toBeChecked();
	const label = input('Max').closest('label')!;
	expect(getComputedStyle(label).color).toBe(resolve('var(--palta-color-content-disabled)', label));

	await rerender({ disabled: true });
	for (const name of ['Low', 'Medium', 'High']) await expect.element(radio(name)).toBeDisabled();
	input('High').click();
	await expect.element(value()).toHaveTextContent('low');
	await settle(input('Low'));
	expect(getComputedStyle(input('Low')).color).toBe(
		resolve('var(--palta-color-content-disabled)', input('Low'))
	);
});

test('a checked radio has an action edge and dot, and the dot grows in', async () => {
	await render(RadioGroupHarness);
	const low = input('Low');

	low.click();
	expect(dot(low)).toHaveLength(1);
	await settle(low);
	const style = getComputedStyle(low);
	expect(style.backgroundSize).toBe('6px 6px');
	expect(style.color).toBe(resolve('var(--palta-color-action)', low));
	expect(style.boxShadow).toContain(
		resolve('color-mix(in oklab, var(--palta-color-action) 25%, transparent)', low)
	);
	expect(style.borderTopLeftRadius).toBe('50%');
});

test('reduced motion shows the dot at once', async () => {
	await render(RadioGroupHarness, { reducedMotion: true });

	input('Low').click();
	expect(dot(input('Low'))).toEqual([]);
	expect(getComputedStyle(input('Low')).backgroundSize).toBe('6px 6px');
});

test('prefers-reduced-motion shows the dot at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(RadioGroupHarness);

	input('Low').click();
	expect(dot(input('Low'))).toEqual([]);
	expect(getComputedStyle(input('Low')).backgroundSize).toBe('6px 6px');
});

test('a vertical group stacks its items, and a horizontal one sets them in a row', async () => {
	const { rerender } = await render(RadioGroupHarness);
	const tops = () =>
		['Low', 'Medium', 'High'].map((name) => input(name).getBoundingClientRect().top);

	expect(new Set(tops()).size).toBe(3);
	await rerender({ orientation: 'horizontal' });
	await expect.element(group()).toHaveAttribute('data-orientation', 'horizontal');
	expect(new Set(tops()).size).toBe(1);
});

test('an item outside RadioGroup.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(RadioGroupItem, { value: 'low' })).rejects.toThrow(
		'RadioGroup.Item must be inside RadioGroup.Root'
	);
});

test('every state has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const props of [
			{ value: 'medium' },
			{ orientation: 'horizontal' as const, value: 'low' },
			{ error: 'Pick an effort.', required: true },
			{ disabled: true, value: 'high' }
		]) {
			const { container, unmount } = await render(RadioGroupHarness, { theme, ...props });
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
