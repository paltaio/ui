import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { allSides, hitsAround } from '../shared.test.utils.js';
import { computed, forcedColors, resolve, settle } from '../style.test.utils.js';
import RadioGroupHarness from './RadioGroupHarness.test.svelte';
import RadioGroupItem from './RadioGroupItem.svelte';
import RadioGroupSegmentedHarness from './RadioGroupSegmentedHarness.test.svelte';
import { dot, input, radio } from './radio-group.test.utils.js';

const group = () => page.getByRole('radiogroup', { name: 'Effort' });
const value = () => page.getByTestId('value');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;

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
	expect(getComputedStyle(input('Low')).borderTopColor).toBe(
		resolve('var(--palta-color-status-danger)', input('Low'))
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

test('reduced motion shows the dot at once', async () => {
	await render(RadioGroupHarness, { reducedMotion: true });

	input('Low').click();
	expect(dot(input('Low'))).toEqual([]);
	expect(getComputedStyle(input('Low')).backgroundSize).toBe('6px 6px');
});

test('a radio takes the pointer 24px each way around its middle, beside its label or inside it', async () => {
	await render(RadioGroupHarness);

	for (const name of ['Local engine', 'Low']) {
		expect(hitsAround(input(name), 3.5), `${name}, 3.5px out`).toEqual(allSides(true));
		expect(hitsAround(input(name), 5), `${name}, 5px out`).toEqual(allSides(false));
	}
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

test('right to left, ArrowLeft checks the next radio and ArrowRight the previous one', async () => {
	await render(RadioGroupHarness, { dir: 'rtl', value: 'low' });

	input('Low').focus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(radio('Medium')).toHaveFocus();
	await expect.element(value()).toHaveTextContent('medium');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(radio('Low')).toHaveFocus();
	await expect.element(value()).toHaveTextContent('low');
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

test('every state has no axe violations in every theme', async () => {
	await expectNoAxe(RadioGroupHarness, [
		{ value: 'medium' },
		{ orientation: 'horizontal', value: 'low' },
		{ error: 'Pick an effort.', required: true },
		{ disabled: true, value: 'high' }
	]);
});

const segment = (input: HTMLInputElement) => {
	const label = input.closest('label');
	if (!label) throw new Error(`${input.value} is not inside a label`);
	return label;
};
const danger = (within: Element) => resolve('var(--palta-color-status-danger)', within);

test('a segmented group renders its items as segment radios in a row, each icon before its label', async () => {
	await render(RadioGroupSegmentedHarness, { value: 'list' });
	const root = page.getByTestId('layout');

	await expect.element(root).toHaveAttribute('data-variant', 'segmented');
	await expect.element(root).toHaveAttribute('data-orientation', 'horizontal');
	const radios = root.getByRole('radio').elements() as HTMLInputElement[];
	expect(radios).toHaveLength(3);
	for (const node of radios) {
		expect(node.classList).toContain('palta-segment-input');
		expect(node.classList).not.toContain('palta-radio');
		expect(segment(node).classList).toContain('palta-segment');
	}
	expect(getComputedStyle(input('List')).backgroundImage).toBe('none');
	expect(new Set(radios.map((node) => segment(node).getBoundingClientRect().top)).size).toBe(1);

	const list = segment(input('List'));
	const icon = list.querySelector('[data-slot="icon"]');
	const text = list.querySelector('.palta-segment-label');
	expect(text?.textContent?.trim()).toBe('List');
	expect(icon!.compareDocumentPosition(text!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('an icon-only segment is square at both sizes', async () => {
	const { rerender } = await render(RadioGroupSegmentedHarness);
	const alignment = page.getByRole('radiogroup', { name: 'Alignment' });

	for (const size of ['sm', 'md'] as const) {
		await rerender({ size });
		const radios = alignment.getByRole('radio').elements() as HTMLInputElement[];
		expect(radios).toHaveLength(3);
		for (const node of radios) {
			const { width, height } = segment(node).getBoundingClientRect();
			expect(width, size).toBe(height);
		}
	}
});

test('warns in development when an icon-only segment has no name', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { unmount } = await render(RadioGroupSegmentedHarness, { unnamed: true });

	expect(warn).toHaveBeenCalledWith(expect.stringMatching(/RadioGroup\.Item.*aria-label/));
	await unmount();
	warn.mockClear();
	await render(RadioGroupSegmentedHarness);
	expect(warn).not.toHaveBeenCalled();
});

test('a Field error marks a segmented group invalid and draws the danger edge around its track', async () => {
	const { rerender } = await render(RadioGroupSegmentedHarness, { value: 'list' });
	const root = page.getByTestId('layout');
	const track = root.element();

	/** The track's 1px edge in `color`, inside its box. */
	const edged = (color: string) => computed('box-shadow', `inset 0 0 0 1px ${color}`, track);

	expect(getComputedStyle(track).boxShadow).toBe(edged('transparent'));
	await rerender({ error: 'Pick a layout.' });
	await expect.element(root).toHaveAttribute('aria-invalid', 'true');
	await settle(track);
	expect(getComputedStyle(track).boxShadow).toBe(edged(danger(track)));
});

test('with the 44px hit area of a coarse pointer a segment takes the pointer 44px tall', async () => {
	await render(RadioGroupSegmentedHarness, { size: 'sm' });
	const track = page.getByRole('radiogroup', { name: 'Alignment' }).element() as HTMLElement;
	track.style.setProperty('--palta-segment-hit', '44px');
	const center = input('Center');
	const box = segment(center).getBoundingClientRect();

	expect(box.height).toBe(22);
	expect(document.elementFromPoint(box.left + box.width / 2, box.top - 10)).toBe(center);
});

test('in a column with the 44px hit area of a coarse pointer, segments are 41px tall and each takes the pointer to the middle of the gap', async () => {
	await render(RadioGroupSegmentedHarness, { size: 'sm', orientation: 'vertical' });
	const track = page.getByTestId('layout').element() as HTMLElement;
	track.style.setProperty('--palta-segment-hit', '44px');
	const [list, board] = [input('List'), input('Board')];
	const first = segment(list).getBoundingClientRect();
	const second = segment(board).getBoundingClientRect();
	const x = first.left + first.width / 2;

	expect([first.height, second.height]).toEqual([41, 41]);
	expect(document.elementFromPoint(x, first.bottom - 1), 'inside the first').toBe(list);
	expect(document.elementFromPoint(x, second.top - 1), 'in the gap above the second').toBe(board);
});

test('in a column with the 24px hit area of a fine pointer, segments keep their height', async () => {
	await render(RadioGroupSegmentedHarness, { size: 'sm', orientation: 'vertical' });
	const heights = ['List', 'Board', 'Table'].map(
		(name) => segment(input(name)).getBoundingClientRect().height
	);

	expect(heights).toEqual([22, 22, 22]);
});

test('every segmented state has no axe violations in every theme', async () => {
	await expectNoAxe(RadioGroupSegmentedHarness, [
		{ value: 'list' },
		{},
		{ error: 'Pick a layout.' },
		{ value: 'board', disabledItem: 'table', size: 'sm' }
	]);
});

test('in forced colors a checked radio has a Highlight ring and dot', async (context) => {
	const system = await forcedColors(context);
	await render(RadioGroupHarness, { value: 'low', reducedMotion: true });
	const node = input('Low');
	await settle(node);
	const style = getComputedStyle(node);

	expect([style.borderTopColor, style.color]).toEqual([system('Highlight'), system('Highlight')]);
	expect(style.backgroundImage).not.toBe('none');
});

test('in forced colors a radio that is checked shows its Highlight ring at once', async (context) => {
	const system = await forcedColors(context);
	await render(RadioGroupHarness);
	const node = input('Low');

	node.click();
	expect(node.checked).toBe(true);
	expect(getComputedStyle(node).borderTopColor).toBe(system('Highlight'));
});
