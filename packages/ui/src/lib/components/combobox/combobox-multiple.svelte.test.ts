import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import {
	frame,
	frames,
	messageNode,
	parkMouse,
	press,
	slot,
	start,
	tab
} from '../shared.test.utils.js';
import { near, outline, rect, resolve, settle } from '../style.test.utils.js';
import ComboboxMultipleHarness from './ComboboxMultipleHarness.test.svelte';

const field = () => page.getByRole('combobox', { name: 'Stops' });
const input = () => field().element() as HTMLInputElement;
const content = () => page.getByTestId('content');
const listbox = () => page.getByRole('listbox');
const value = () => page.getByTestId('value');
const status = () => slot('combobox-status');
const said = () => (status().textContent ?? '').trim();
const remove = (label: string) =>
	page.getByRole('button', { name: `Remove ${label}`, exact: true });

/** The box around the chips, the field and the chevron. */
function fieldBox() {
	const node = input().closest<HTMLElement>('[data-slot="combobox"]');
	if (!node) throw new Error('the field is not in its box');
	return node;
}

const toggle = () => fieldBox().querySelector<HTMLButtonElement>('[data-slot="combobox-toggle"]')!;
/** The chips that stay, leaving out chips that fade out after a removal. */
const chipNodes = () => [
	...fieldBox().querySelectorAll<HTMLElement>('[data-slot="combobox-chip"]:not([data-leaving])')
];
const chipText = (chip: Element) =>
	(chip.querySelector('[data-slot="combobox-chip-text"]')?.textContent ?? '').trim();
/** The labels of the chips, in order. */
const chips = () => chipNodes().map(chipText);
/** The text of the chip with this label, outside the list's options of the same name. */
const chipNamed = (label: string) => page.getByRole('list').getByText(label, { exact: true });
const badge = (chip: HTMLElement) => chip.querySelector<HTMLElement>('[data-slot="badge"]')!;

function optionNode(code: string) {
	const node = content()
		.element()
		.querySelector<HTMLElement>(`[role="option"][data-value="${code}"]`);
	if (!node) throw new Error(`no option has the value ${code}`);
	return node;
}
const option = (code: string) => page.elementLocator(optionNode(code));
const checked = (code: string) =>
	optionNode(code).querySelector('[data-slot="combobox-item-indicator"] svg') !== null;

/** The labels of the options the list shows, in order. */
const shown = () =>
	[...content().element().querySelectorAll<HTMLElement>('[role="option"]:not([hidden])')].map(
		(node) => (node.querySelector('[data-slot="combobox-item-text"]')?.textContent ?? '').trim()
	);

/** Waits for the option of `code` to be the highlighted one: the field's active descendant. */
async function highlighted(code: string) {
	await expect
		.poll(() => {
			const id = input().getAttribute('aria-activedescendant');
			return id ? (document.getElementById(id)?.dataset.value ?? null) : null;
		})
		.toBe(code);
	expect(optionNode(code).hasAttribute('data-highlighted')).toBe(true);
}

/** `field` for the text field, else the label of the chip that holds the focused element. */
function focused() {
	const active = document.activeElement;
	if (active === input()) return 'field';
	const chip = active?.closest('[data-slot="combobox-chip"]');
	return chip ? chipText(chip) : String(active?.localName);
}

/** Dispatches a keydown, which the component handles as it handles a pressed key, and returns it. */
function keydown(target: Element, key: string, init: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', { ...init, key, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
}

const message = () => messageNode(status());

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });
const danger = 'color-mix(in oklab, var(--palta-color-status-danger) 45%, transparent)';
const many = ['SCQ', 'GRU', 'ICN', 'ORD', 'YYZ', 'HND', 'NRT', 'MEX', 'DUS', 'ZRH'];

afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

test('picks append in pick order, a second pick of a value removes it, and each change hands out a new array once', async () => {
	const onValueChange = vi.fn();
	const given = ['LIS'];
	await render(ComboboxMultipleHarness, { value: given, withItems: true, onValueChange });
	await tab(field());

	await userEvent.keyboard('mad{Enter}');
	await userEvent.keyboard('auck{Enter}');
	await userEvent.keyboard('mad{Enter}');
	await expect.element(value()).toHaveTextContent('LIS, AKL');
	expect(chips()).toEqual(['Lisbon', 'Auckland']);
	expect(onValueChange.mock.calls).toEqual([
		[['LIS', 'MAD']],
		[['LIS', 'MAD', 'AKL']],
		[['LIS', 'AKL']]
	]);
	expect(given).toEqual(['LIS']);
});

test('first in a modal dialog, with chips, the field takes the focus the dialog gives when it opens', async () => {
	await render(ComboboxMultipleHarness, { value: ['LIS', 'MAD'], withItems: true, inDialog: true });
	await expect.element(page.getByRole('dialog', { name: 'Route' })).toBeVisible();
	await expect.element(field()).toHaveFocus();
});

test('Tab and a press outside close the list and empty the typed text; neither they nor a value from outside call onValueChange', async () => {
	const onValueChange = vi.fn();
	const onInputValueChange = vi.fn();
	const { rerender } = await render(ComboboxMultipleHarness, {
		value: ['LIS'],
		withItems: true,
		onValueChange,
		onInputValueChange
	});
	await tab(field());

	await userEvent.keyboard('ma');
	await expect.element(listbox()).toBeVisible();
	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'Add' })).toHaveFocus();
	await expect.element(field()).toHaveValue('');
	expect(onInputValueChange.mock.calls).toEqual([['m'], ['ma'], ['']]);

	await tab(field());
	await userEvent.keyboard('x');
	await expect.element(listbox()).toBeVisible();
	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
	await expect.element(field()).toHaveValue('');
	expect(chips()).toEqual(['Lisbon']);

	await rerender({ value: ['NBO', 'SIN'] });
	await expect.poll(chips).toEqual(['Nairobi', 'Singapore']);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('Escape closes the open list and keeps the text, then empties the text, both prevented; with neither it is left unprevented, and the value never changes', async () => {
	const onValueChange = vi.fn();
	const onInputValueChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['LIS'],
		withItems: true,
		onValueChange,
		onInputValueChange
	});
	await tab(field());

	await userEvent.keyboard('ma');
	await expect.element(listbox()).toBeVisible();
	expect(keydown(input(), 'Escape').defaultPrevented).toBe(true);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('ma');

	expect(keydown(input(), 'Escape').defaultPrevented).toBe(true);
	await expect.element(field()).toHaveValue('');
	expect(onInputValueChange.mock.calls).toEqual([['m'], ['ma'], ['']]);

	// Unprevented, it reaches a dialog around the field, which closes.
	expect(keydown(input(), 'Escape').defaultPrevented).toBe(false);
	await expect.element(field()).toHaveFocus();
	expect(chips()).toEqual(['Lisbon']);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('a held Enter on the open list picks the highlighted option once, and its repeats are prevented and change nothing', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxMultipleHarness, { withItems: true, onValueChange });
	await tab(field());
	await userEvent.keyboard('lis');
	await highlighted('LIS');

	await userEvent.keyboard('{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['LIS']);
	for (let i = 0; i < 2; i++) {
		expect(keydown(input(), 'Enter', { repeat: true }).defaultPrevented, `repeat ${i + 1}`).toBe(
			true
		);
	}
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('a pick by Enter or by a click keeps the list open, empties the text, shows every item again, and leaves the picked option highlighted, in view, selected and checked', async () => {
	const onInputValueChange = vi.fn();
	await render(ComboboxMultipleHarness, { onInputValueChange });
	await tab(field());

	await userEvent.keyboard('zur');
	await highlighted('ZRH');
	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveValue('');
	expect(onInputValueChange.mock.calls.at(-1)).toEqual(['']);
	await expect.element(listbox()).toBeVisible();
	await expect.poll(() => shown().length).toBe(24);
	await highlighted('ZRH');
	await expect
		.poll(() => {
			const row = rect(optionNode('ZRH'));
			const list = rect(content().element());
			return row.top >= list.top - 0.5 && row.bottom <= list.bottom + 0.5;
		})
		.toBe(true);

	await userEvent.keyboard('ma');
	await expect.poll(shown).toEqual(['Madrid', 'Málaga']);
	await highlighted('MAD');
	await press(option('AGP'));
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveValue('');
	await expect.poll(() => shown().length).toBe(24);
	await highlighted('AGP');
	await expect.element(value()).toHaveTextContent('ZRH, AGP');

	for (const code of ['ZRH', 'AGP']) {
		await expect.element(option(code)).toHaveAttribute('aria-selected', 'true');
		await expect.element(option(code)).toHaveAttribute('data-state', 'checked');
		expect(checked(code), code).toBe(true);
	}
	await expect.element(option('MAD')).toHaveAttribute('aria-selected', 'false');
	expect(checked('MAD')).toBe(false);
});

test('there is a chip per value, in value order, labelled from its item once mounted, else by the value, also when its label is empty and in its announcement; the chips are list items beside the field, with remove buttons out of the tab order', async () => {
	const { unmount } = await render(ComboboxMultipleHarness, { value: ['TXL', 'LIS', 'AKL'] });

	expect(chips()).toEqual(['TXL', 'LIS', 'AKL']);
	const list = fieldBox().querySelector('ul')!;
	expect(list.getAttribute('role')).toBe('list');
	expect([...list.children].map((child) => child.localName)).toEqual(['li', 'li', 'li']);
	expect(input().closest('ul')).toBeNull();
	const button = remove('LIS').element();
	expect(button.getAttribute('type')).toBe('button');
	expect(button.getAttribute('tabindex')).toBe('-1');

	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(chips()).toEqual(['TXL', 'Lisbon', 'Auckland']);
	await expect.element(remove('Lisbon')).toBeInTheDocument();
	await expect.element(remove('TXL')).toBeInTheDocument();
	await unmount();

	await render(ComboboxMultipleHarness, { withItems: true, unlabelled: 'AKL' });
	await tab(field());
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.poll(chips).toEqual(['AKL']);
	await expect.element(remove('AKL')).toBeInTheDocument();
	expect(said()).toBe('Added AKL');
});

test('a value with duplicates shows each value once without writing back, and the next edit hands out the list without them', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const onValueChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD', 'LIS'],
		withItems: true,
		onValueChange
	});

	expect(chips()).toEqual(['Lisbon', 'Madrid']);
	await expect.element(value()).toHaveTextContent('LIS, MAD, LIS');
	expect(warn).toHaveBeenCalledWith(
		'Combobox.Root: value holds a value more than once; each shows once'
	);

	await tab(field());
	await userEvent.keyboard('auck{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['LIS', 'MAD', 'AKL']);
	expect(chips()).toEqual(['Lisbon', 'Madrid', 'Auckland']);
});

test('Backspace in an empty field removes the last chip with the list left open; with text it edits the text, and a repeating one removes nothing', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD', 'AKL'],
		withItems: true,
		onValueChange
	});
	await tab(field());

	await userEvent.keyboard('ma');
	await expect.element(listbox()).toBeVisible();
	await userEvent.keyboard('{Backspace}{Backspace}');
	await expect.element(field()).toHaveValue('');
	expect(chips()).toEqual(['Lisbon', 'Madrid', 'Auckland']);

	await userEvent.keyboard('{Backspace}');
	await expect.poll(chips).toEqual(['Lisbon', 'Madrid']);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['LIS', 'MAD']);
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveFocus();

	keydown(input(), 'Backspace', { repeat: true });
	await frame();
	expect(chips()).toEqual(['Lisbon', 'Madrid']);
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('with text ArrowLeft moves the caret; from an empty field it focuses the last chip button, where Escape is left to the browser', async () => {
	await render(ComboboxMultipleHarness, { value: ['LIS', 'MAD', 'AKL'], withItems: true });
	await tab(field());

	await userEvent.keyboard('a{ArrowLeft}');
	await expect.element(field()).toHaveFocus();
	expect(input().selectionStart).toBe(0);
	await userEvent.keyboard('{Delete}');
	await expect.element(field()).toHaveValue('');

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(remove('Auckland')).toHaveFocus();
	expect(keydown(remove('Auckland').element(), 'Escape').defaultPrevented).toBe(false);
	await expect.element(remove('Auckland')).toHaveFocus();
	expect(chips()).toEqual(['Lisbon', 'Madrid', 'Auckland']);
});

test('right to left, by the root dir or by the Config direction, ArrowRight reaches the chips and the arrows between them swap', async () => {
	for (const props of [{ dir: 'rtl' }, { configDir: 'rtl' }] as const) {
		const { unmount } = await render(ComboboxMultipleHarness, {
			value: ['LIS', 'MAD'],
			withItems: true,
			...props
		});
		await tab(field());

		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(field()).toHaveFocus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(remove('Madrid')).toHaveFocus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(remove('Lisbon')).toHaveFocus();
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		await expect.element(field()).toHaveFocus();
		await unmount();
	}
});

test('Backspace and Delete on a chip button move focus before the value changes', async () => {
	const at: string[] = [];
	const onValueChange = vi.fn<(value: string[]) => void>(() => {
		at.push(focused());
	});
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD', 'AKL'],
		withItems: true,
		onValueChange
	});
	await tab(field());
	await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
	await expect.element(remove('Madrid')).toHaveFocus();

	await userEvent.keyboard('{Backspace}');
	await expect.element(remove('Lisbon')).toHaveFocus();
	await userEvent.keyboard('{Delete}');
	await expect.element(remove('Auckland')).toHaveFocus();
	expect(onValueChange.mock.calls.map(([next]) => next)).toEqual([['LIS', 'AKL'], ['AKL']]);
	expect(at).toEqual(['Lisbon', 'Auckland']);
});

test('each pick and removal is announced with its label in a fresh text node, and the message stays through Escape and Tab until the next input', async () => {
	const { rerender } = await render(ComboboxMultipleHarness, { withItems: true });
	await tab(field());

	await userEvent.keyboard('lis{Enter}');
	await expect.poll(said).toBe('Added Lisbon');
	await userEvent.keyboard('{Enter}');
	await expect.poll(said).toBe('Removed Lisbon');
	await userEvent.keyboard('{Enter}');
	await expect.poll(said).toBe('Added Lisbon');
	const again = message();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await userEvent.tab();
	await expect.element(field()).not.toHaveFocus();
	expect(said()).toBe('Added Lisbon');
	expect(message()).toBe(again);

	// A value from outside announces nothing, and the same message twice is a new text node.
	await tab(field());
	await userEvent.keyboard('{Backspace}');
	await expect.poll(said).toBe('Removed Lisbon');
	const first = message();
	await rerender({ value: ['LIS'] });
	await expect.poll(chips).toEqual(['Lisbon']);
	expect(message()).toBe(first);
	await userEvent.keyboard('{Backspace}');
	await expect.poll(message).not.toBe(first);
	expect(said()).toBe('Removed Lisbon');

	await userEvent.keyboard('a');
	await expect.poll(said).toBe('');
});

test('the Empty text, once typing pauses, replaces the message of a chip removed in the meantime', async () => {
	await render(ComboboxMultipleHarness, { value: ['LIS'], withItems: true });
	await tab(field());
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

	await userEvent.keyboard('zz');
	await expect.element(page.getByText('No airport matches.')).toBeVisible();
	// A click with no press, so the field keeps focus and its text.
	(remove('Lisbon').element() as HTMLButtonElement).click();
	await expect.poll(said).toBe('Removed Lisbon');
	await expect.element(field()).toHaveValue('zz');
	vi.advanceTimersByTime(1400);
	await expect.poll(said).toBe('No airport matches.');
});

test('the field takes its name, description, error and required from the Field, renders no form input, shows the placeholder only while empty and no chip list while empty, has a div box marked data-multiple, and opens a multiselectable list', async () => {
	await render(ComboboxMultipleHarness, {
		withItems: true,
		error: 'Add at least two stops.',
		required: true
	});
	const box = fieldBox();

	expect(box.localName).toBe('div');
	expect(box.hasAttribute('data-multiple')).toBe(true);
	await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(field()).toHaveAttribute('aria-required', 'true');
	await expect.element(field()).not.toHaveAttribute('required');
	await expect
		.element(field())
		.toHaveAccessibleDescription(/^In travel order\.\s*Add at least two stops\.$/);
	expect(page.getByTestId('stage').element().querySelectorAll('input')).toHaveLength(1);
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a stop');
	expect(box.querySelector('ul')).toBeNull();

	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toHaveAttribute('aria-multiselectable', 'true');
	await userEvent.keyboard('{Enter}');
	await expect.poll(chips).toEqual(['Auckland']);
	await expect.element(field()).not.toHaveAttribute('placeholder');

	await userEvent.keyboard('{Backspace}');
	await expect.poll(chips).toEqual([]);
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a stop');
	await expect.element(page.getByRole('list')).not.toBeInTheDocument();
});

test('while there are chips the field is described by their labels first, then by the Field description and error', async () => {
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD'],
		withItems: true,
		error: 'Add at least two stops.'
	});
	const labels = () => document.querySelector<HTMLElement>('[data-slot="combobox-values-text"]');
	const description = page.getByText('In travel order.').element().id;
	const error = document.querySelector('[data-slot="field-error"]')!.id;

	expect(labels()?.hidden).toBe(true);
	expect(labels()?.textContent?.trim()).toBe(listFormat.format(['Lisbon', 'Madrid']));
	expect(input().getAttribute('aria-describedby')).toBe(`${labels()?.id} ${description} ${error}`);

	await tab(field());
	await userEvent.keyboard('auck{Enter}');
	await expect
		.poll(() => labels()?.textContent?.trim())
		.toBe(listFormat.format(['Lisbon', 'Madrid', 'Auckland']));

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}');
	await expect.poll(chips).toEqual([]);
	expect(labels()).toBeNull();
	expect(input().getAttribute('aria-describedby')).toBe(`${description} ${error}`);
});

test('disabled, the field, the chevron and the remove buttons are disabled, the chips keep their labels in the disabled tone, and no key or press changes the value or opens the list', async () => {
	const onValueChange = vi.fn();
	const onOpenChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD'],
		withItems: true,
		disabled: true,
		onValueChange,
		onOpenChange
	});

	await expect.element(field()).toBeDisabled();
	await expect.element(remove('Lisbon')).toBeDisabled();
	await expect.element(remove('Madrid')).toBeDisabled();
	expect(toggle().disabled).toBe(true);
	expect(chips()).toEqual(['Lisbon', 'Madrid']);
	expect(chipNodes().map((chip) => badge(chip).dataset.tone)).toEqual(['disabled', 'disabled']);

	await press(remove('Lisbon'));
	await press(chipNamed('Madrid'));
	keydown(input(), 'Backspace');
	await frame();
	expect(chips()).toEqual(['Lisbon', 'Madrid']);
	expect(content().query()).toBeNull();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('with a Field error the box has the danger edge, and disabled the disabled look replaces it', async () => {
	const { rerender } = await render(ComboboxMultipleHarness, {
		value: ['LIS'],
		withItems: true,
		error: 'Add at least two stops.'
	});
	const box = fieldBox();

	await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
	expect(getComputedStyle(box).borderTopColor).toBe(resolve(danger, box));

	await rerender({ disabled: true });
	await expect.element(field()).toBeDisabled();
	await settle(box);
	const style = getComputedStyle(box);
	expect(style.borderTopColor).toBe(resolve('var(--palta-color-border-subtle)', box));
	expect(style.boxShadow).toBe('none');
	expect(style.color).toBe(resolve('var(--palta-color-content-disabled)', box));
});

test('a focused remove button draws the ring 2px inside its edge', async () => {
	await render(ComboboxMultipleHarness, { value: ['LIS'], withItems: true });
	await tab(field());
	await userEvent.keyboard('{ArrowLeft}');
	const button = remove('Lisbon').element();
	await expect.element(remove('Lisbon')).toHaveFocus();
	await settle(button);

	expect(outline(button)).toEqual([
		'solid',
		'2px',
		'-2px',
		resolve('var(--palta-color-focus)', button)
	]);
});

for (const size of ['sm', 'md'] as const) {
	test(`at size ${size} one line of chips sits at even insets; in a box of several lines the chips stay inside it and the chevron keeps its one-line size on the first line, and the open list follows the box`, async () => {
		const { rerender } = await render(ComboboxMultipleHarness, {
			size,
			value: ['LIS', 'MAD'],
			withItems: true
		});
		const box = fieldBox();
		const one = rect(box);
		for (const chip of chipNodes()) {
			const b = rect(badge(chip));
			expect(b.height).toBe(20);
			near(b.top - one.top, one.bottom - b.bottom, 'top and bottom insets', 0.5);
		}
		const first = rect(badge(chipNodes()[0]));
		near(first.left - one.left, first.top - one.top, 'start inset and top inset', 0.5);
		const chevron = rect(toggle());

		await tab(field());
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(listbox()).toBeVisible();
		await expect.poll(() => rect(content().element()).top - rect(box).bottom).toBeCloseTo(4, 0);
		await userEvent.keyboard('santiago{Enter}');
		await expect.poll(() => rect(box).height).toBeGreaterThan(one.height);
		await expect.poll(() => rect(content().element()).top - rect(box).bottom).toBeCloseTo(4, 0);
		await userEvent.keyboard('{Escape}');
		await expect.element(content()).not.toBeInTheDocument();

		await rerender({ value: many });
		await expect.poll(() => chipNodes().length).toBe(many.length);
		const grown = rect(box);
		for (const part of [...chipNodes(), input()]) {
			const b = rect(part);
			expect(b.left).toBeGreaterThanOrEqual(grown.left - 0.5);
			expect(b.right).toBeLessThanOrEqual(grown.right + 0.5);
		}
		const now = rect(toggle());
		expect([now.width, now.height]).toEqual([chevron.width, chevron.height]);
		near(now.top - grown.top, chevron.top - one.top, 'the chevron on the first line', 0.5);
		near(grown.right - now.right, one.right - chevron.right, 'the chevron at the end', 0.5);
	});
}

test('the open list is as wide as the box, cuts a long label inside it, and keeps that width while a filter hides the long label', async () => {
	await render(ComboboxMultipleHarness, { withItems: true, width: '16rem' });
	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	const width = () => rect(listbox().element()).width;
	const boxWidth = rect(fieldBox()).width;

	await expect.poll(width).toBeCloseTo(boxWidth, 0);
	const long = optionNode('SCQ');
	const text = long.querySelector<HTMLElement>('[data-slot="combobox-item-text"]')!;
	expect(rect(long).right).toBeLessThanOrEqual(rect(listbox().element()).right + 0.5);
	expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);

	await userEvent.keyboard('mad');
	await expect.poll(shown).toEqual(['Madrid']);
	expect(width()).toBeCloseTo(boxWidth, 0);
});

test('a press on a remove button removes its chip and keeps focus in the field, the open list open and the typed text', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD'],
		withItems: true,
		onValueChange
	});
	await tab(field());
	await userEvent.keyboard('ma');
	await expect.element(listbox()).toBeVisible();
	const blurs: Event[] = [];
	input().addEventListener('blur', (event) => blurs.push(event));

	await press(remove('Lisbon'));
	await expect.poll(chips).toEqual(['Madrid']);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['MAD']);
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveValue('ma');
	await expect.element(listbox()).toBeVisible();
	expect(blurs).toHaveLength(0);
});

test('a field mounted again under the same root starts as at a first render: no pointer counts as over its chips, and no chip held before comes back', async () => {
	const { rerender } = await render(ComboboxMultipleHarness, {
		value: ['LIS', 'MAD', 'AKL'],
		withItems: true
	});
	// Removed under the pointer, Madrid keeps its space until the pointer leaves the chips.
	await press(remove('Madrid'));
	await expect.poll(chips).toEqual(['Lisbon', 'Auckland']);
	// A rerender sets every prop again, so it carries the value the removal left.
	const left = ['LIS', 'AKL'];
	await rerender({ inputShown: false, value: left });
	await parkMouse();
	await rerender({ inputShown: true, value: left });
	await expect.element(field()).toBeInTheDocument();
	expect(fieldBox().querySelector('[data-leaving]'), 'a chip held before').toBeNull();

	await tab(field());
	await userEvent.keyboard('{Backspace}');
	await expect.poll(chips).toEqual(['Lisbon']);
	await expect.poll(() => fieldBox().querySelector('[data-leaving]')).toBeNull();
});

test('a press on a chip outside its remove button opens and closes the list', async () => {
	await render(ComboboxMultipleHarness, { value: ['LIS', 'MAD'], withItems: true });
	const text = chipNamed('Lisbon');

	await press(text);
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	await press(text);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	expect(chips()).toEqual(['Lisbon', 'Madrid']);
});

test('a picked disabled option is not unpicked from the list, and its chip still removes', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxMultipleHarness, {
		value: ['IST'],
		withItems: true,
		disabledValue: 'IST',
		onValueChange
	});
	await tab(field());

	await userEvent.keyboard('ist');
	await expect.poll(shown).toEqual(['Istanbul']);
	await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{Enter}');
	await press(option('IST'));
	await expect.element(listbox()).toBeVisible();
	await expect.element(option('IST')).toHaveAttribute('aria-selected', 'true');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
	await expect.poll(chips).toEqual([]);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([]);
});

test('with values picked, ArrowDown opens at the first option and ArrowUp at the last, and a press opens with none highlighted, at the top of the list', async () => {
	await render(ComboboxMultipleHarness, { value: ['MAD'], withItems: true });
	await tab(field());

	await userEvent.keyboard('{ArrowDown}');
	await highlighted('AKL');
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await userEvent.keyboard('{ArrowUp}');
	await highlighted('ZRH');
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await press(field());
	await expect.element(listbox()).toBeVisible();
	await frames(3);
	await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
	expect(content().element().scrollTop).toBe(0);
});

test('empty, with chips, invalid, disabled, with a focused chip button, and with the open list it has no axe violations in every theme', async () => {
	const chosen = { value: ['LIS', 'MAD'], withItems: true };
	await expectNoAxe(ComboboxMultipleHarness, [
		{},
		chosen,
		{ ...chosen, error: 'Add at least two stops.' },
		{ ...chosen, disabled: true }
	]);
	await expectNoAxe(ComboboxMultipleHarness, [chosen], {
		prepare: async () => {
			await tab(field());
			await userEvent.keyboard('{ArrowLeft}');
			await expect.element(remove('Madrid')).toHaveFocus();
		}
	});
	await expectNoAxe(ComboboxMultipleHarness, [chosen], {
		prepare: async () => {
			await tab(field());
			await userEvent.keyboard('{ArrowDown}');
			await expect.element(listbox()).toHaveAttribute('aria-multiselectable', 'true');
		}
	});
});
