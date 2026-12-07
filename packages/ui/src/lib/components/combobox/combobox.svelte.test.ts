import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { flushSync } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { at, frame, parkMouse, press, start, tab } from '../shared.test.utils.js';
import { settle, transitions } from '../style.test.utils.js';
import ComboboxHarness from './ComboboxHarness.test.svelte';
import ComboboxItem from './ComboboxItem.svelte';
import type { ComboboxFilter } from './types.js';

const field = () => page.getByRole('combobox', { name: 'Region' });
const listbox = () => page.getByRole('listbox');
const content = () => page.getByTestId('content');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const toggle = () =>
	page.getByTestId('stage').element().querySelector('[data-slot="combobox-toggle"]')!;
const value = () => page.getByTestId('value');
const submitted = () => page.getByTestId('submitted');
const status = () => document.querySelector<HTMLElement>('[data-slot="combobox-status"]')!;

const regions = [
	{ value: 'ams', label: 'Amsterdam' },
	{ value: 'fra', label: 'Frankfurt' }
];

const box = (locator: Locator) => locator.element().getBoundingClientRect();
const input = () => field().element() as HTMLInputElement;
const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

/** The labels of the options the list shows, in order. */
const shown = () =>
	[...content().element().querySelectorAll<HTMLElement>('[role="option"]:not([hidden])')].map(
		(node) => (node.querySelector('[data-slot="combobox-item-text"]')?.textContent ?? '').trim()
	);

/** Whether the option is the highlighted one: the field's active descendant. */
async function highlighted(name: string) {
	const node = option(name).element();
	await expect.element(field()).toHaveAttribute('aria-activedescendant', node.id);
	await expect.element(option(name)).toHaveAttribute('data-highlighted', '');
}

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

/** Fakes the timers behind the announcement delay, so a test steps through it. */
const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

test('the field is a text combobox wired to its Field, with list autocomplete and the placeholder', async () => {
	await render(ComboboxHarness, { error: 'Pick where the hosts run.', required: true });

	expect(input().tagName).toBe('INPUT');
	expect(input().type).toBe('text');
	await expect.element(field()).toHaveAttribute('aria-autocomplete', 'list');
	await expect.element(field()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(field()).toHaveAttribute('aria-required', 'true');
	await expect.element(field()).toHaveAttribute('autocomplete', 'off');
	await expect.element(field()).toHaveAttribute('spellcheck', 'false');
	await expect.element(field()).not.toHaveAttribute('aria-controls');
	await expect.element(field()).toHaveAccessibleDescription(/Where the hosts run/);
	await expect.element(field()).toHaveAttribute('placeholder', 'Search regions');
	await expect.element(field()).toHaveValue('');
	expect(toggle().getAttribute('tabindex')).toBe('-1');
	expect(content().query()).toBeNull();
});

test('typing opens the list, named by the field label, filters it with diacritics folded, and highlights the first match', async () => {
	const onOpenChange = vi.fn();
	const onInputValueChange = vi.fn();
	await render(ComboboxHarness, { onOpenChange, onInputValueChange });
	await tab(field());

	await userEvent.keyboard('sao');
	await expect.element(listbox()).toBeVisible();
	await expect.element(listbox()).toHaveAccessibleName('Region');
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(field()).toHaveAttribute('aria-controls', content().element().id);
	await highlighted('São Paulo');
	expect(shown()).toEqual(['São Paulo']);
	// The group with no match, and the separators, are hidden with the items.
	await expect.element(page.getByTestId('europe')).not.toBeVisible();
	await expect.element(page.getByTestId('separator')).not.toBeVisible();
	await expect.element(page.getByText('Americas')).toBeVisible();

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}FR');
	await highlighted('Frankfurt');
	expect(shown()).toEqual(['Frankfurt']);
	await expect.element(field()).toHaveValue('FR');
	await expect.element(page.getByTestId('text')).toHaveTextContent('FR');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
	expect(onInputValueChange.mock.calls.at(-1)).toEqual(['FR']);
});

test('the arrow keys move the highlight, skip disabled and hidden options, and stop at both ends', async () => {
	await render(ComboboxHarness);
	await tab(field());

	// Dublin is disabled, and Frankfurt between it and Falkenstein does not match.
	await userEvent.keyboard('in');
	expect(shown()).toEqual(['Dublin', 'Falkenstein', 'Singapore']);
	await highlighted('Falkenstein');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Singapore 3 zones');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Singapore 3 zones');
	await userEvent.keyboard('{ArrowUp}{ArrowUp}');
	await highlighted('Falkenstein');
	await expect.element(field()).toHaveFocus();
});

test('ArrowDown and ArrowUp open the list at the first and the last option, Alt+ArrowDown with none highlighted', async () => {
	await render(ComboboxHarness);
	await tab(field());

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	await highlighted('Amsterdam');
	expect(shown()).toHaveLength(8);
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await userEvent.keyboard('{ArrowUp}');
	await highlighted('Singapore 3 zones');
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Amsterdam');
});

test('with a value and items the field shows its label before opening, and opening shows every item with its option highlighted', async () => {
	await render(ComboboxHarness, { value: 'fra', items: regions });

	await expect.element(field()).toHaveValue('Frankfurt');
	await expect.element(page.getByTestId('text')).toHaveTextContent('Frankfurt');
	expect(content().query()).toBeNull();
	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Frankfurt');
	expect(shown()).toHaveLength(8);
	await expect.element(option('Frankfurt')).toHaveAttribute('aria-selected', 'true');
	await expect.element(option('Amsterdam')).toHaveAttribute('aria-selected', 'false');
	const check = (name: string) =>
		option(name).element().querySelector('[data-slot="combobox-item-indicator"] svg');
	expect(check('Frankfurt')).not.toBeNull();
	expect(check('Amsterdam')).toBeNull();
});

test('Home and End move the caret in the field, not the highlight', async () => {
	await render(ComboboxHarness);
	await tab(field());

	await userEvent.keyboard('n');
	await highlighted('Frankfurt');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Falkenstein');
	await userEvent.keyboard('{Home}');
	expect(input().selectionStart).toBe(0);
	await highlighted('Falkenstein');
	await userEvent.keyboard('{End}');
	expect(input().selectionStart).toBe(1);
	await highlighted('Falkenstein');
});

test('Enter chooses the highlighted option, closes the list, and puts its label in the field', async () => {
	const onValueChange = vi.fn();
	const onInputValueChange = vi.fn();
	await render(ComboboxHarness, { onValueChange, onInputValueChange });
	await tab(field());

	await userEvent.keyboard('mon{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('yul');
	await expect.element(field()).toHaveValue('Montreal');
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('yul');
	expect(onInputValueChange.mock.calls).toEqual([['m'], ['mo'], ['mon'], ['Montreal']]);

	// Reopened, the list shows every item again.
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Montreal');
	expect(shown()).toHaveLength(8);
});

test('Escape closes the list, and a second Escape puts the label of the value back', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { value: 'ams', items: regions, onValueChange });
	await tab(field());

	await userEvent.keyboard('{Control>}a{/Control}fra');
	await expect.element(listbox()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('fra');

	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveValue('Amsterdam');
	await expect.element(page.getByTestId('text')).toHaveTextContent('Amsterdam');
	await expect.element(value()).toHaveTextContent('ams');
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('the Enter and Escape that end an input method composition neither choose, close, nor put the label back', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { value: 'ams', items: regions, onValueChange });
	await tab(field());
	const composing = async (keys: string[]) => {
		for (const as of ['safari', 'composing'] as const) {
			for (const key of keys) {
				const event = composingKeydown(input(), key, as);
				expect.soft(event.defaultPrevented, `${as} ${key}`).toBe(false);
			}
		}
		await frame();
	};

	await userEvent.keyboard('{Control>}a{/Control}fra');
	await highlighted('Frankfurt');
	await composing(['Enter', 'Escape']);
	await expect.element(listbox()).toBeVisible();
	await highlighted('Frankfurt');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await composing(['Escape']);
	await expect.element(field()).toHaveValue('fra');
	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveValue('Amsterdam');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Control>}a{/Control}fra{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('fra');
});

test('Tab closes the list without choosing, moves focus on, and puts the label back', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { value: 'ams', items: regions, onValueChange });
	await tab(field());

	await userEvent.keyboard('{Control>}a{/Control}fr{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('textbox', { name: 'Host' })).toHaveFocus();
	await expect.element(field()).toHaveValue('Amsterdam');
	await expect.element(value()).toHaveTextContent('ams');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('leaving the field puts the label back, and leaving it cleared clears the value', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { value: 'ams', items: regions, onValueChange });
	await tab(field());

	await userEvent.keyboard('x');
	await expect.element(content()).toBeVisible();
	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
	await expect.element(field()).toHaveValue('Amsterdam');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.tab();
	await userEvent.keyboard('{Control>}a{/Control}{Backspace}');
	await expect.element(field()).toHaveValue('');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('');
	await expect.element(value()).toHaveTextContent('none');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('');
});

test('a press on the field opens the list and a second closes it; the chevron does too and keeps focus in the field', async () => {
	await render(ComboboxHarness);

	await press(field());
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	// Opened by a pointer with no value, the list highlights nothing until the pointer or a key.
	await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
	await press(field());
	await expect.element(content()).not.toBeInTheDocument();

	await press(start());
	const chevron = page.elementLocator(toggle());
	await press(chevron);
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	await press(chevron);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
});

test('a double click on the field opens the list and leaves it open', async () => {
	await render(ComboboxHarness);

	await field().dblClick();
	await expect.element(listbox()).toBeVisible();
	await expect.element(field()).toHaveAttribute('aria-expanded', 'true');
});

test('the pointer highlights the option under it, and a click chooses it', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { onValueChange });
	await press(field());
	await expect.element(listbox()).toBeVisible();

	await commands.mouse({ to: at(option('New York')) });
	await highlighted('New York');
	await commands.mouse({ to: at(option('Dublin')) });
	await highlighted('New York');

	await press(option('Dublin'));
	await expect.element(listbox()).toBeVisible();
	await press(option('New York'));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('nyc');
	await expect.element(field()).toHaveValue('New York');
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('nyc');
});

test('a click on the field label focuses the field without opening the list', async () => {
	await render(ComboboxHarness);

	await page.getByText('Region', { exact: true }).click();
	await expect.element(field()).toHaveFocus();
	expect(content().query()).toBeNull();
});

test('a press that starts on the chevron and is released elsewhere leaves a later click on the field label without effect', async () => {
	await render(ComboboxHarness);

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(page.elementLocator(toggle())), button: 'down' });
	await commands.mouse({ to: at(start()), button: 'up' });
	expect(content().query()).toBeNull();

	await page.getByText('Region', { exact: true }).click();
	await expect.element(field()).toHaveFocus();
	expect(content().query()).toBeNull();
});

test('nothing matching shows the Empty row in a list that is not a listbox', async () => {
	await render(ComboboxHarness);
	await tab(field());

	await userEvent.keyboard('zz');
	await expect.element(page.getByText('No region matches.')).toBeVisible();
	expect(shown()).toEqual([]);
	await expect.element(content()).not.toHaveAttribute('role');
	await expect.element(content()).not.toHaveAttribute('aria-labelledby');
	await expect.element(content()).not.toHaveAttribute('aria-label');
	await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toBeVisible();

	await userEvent.keyboard('{Backspace}{Backspace}a');
	await highlighted('Amsterdam');
	await expect.element(page.getByText('No region matches.')).not.toBeInTheDocument();
	await expect.element(content()).toHaveAttribute('role', 'listbox');
	await expect.element(listbox()).toHaveAccessibleName('Region');
});

test('a query that matches nothing is announced 1400 ms after the last keystroke, with the Empty text', async () => {
	await render(ComboboxHarness);
	await tab(field());
	fakeTimers();

	await userEvent.keyboard('zz');
	await expect.element(page.getByText('No region matches.')).toBeVisible();
	vi.advanceTimersByTime(1000);
	flushSync();
	expect(status().textContent).toBe('');

	await userEvent.keyboard('z');
	vi.advanceTimersByTime(1399);
	flushSync();
	expect(status().textContent).toBe('');
	vi.advanceTimersByTime(1);
	await expect.poll(() => status().textContent).toBe('No region matches.');

	// An item showing empties the region at once.
	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}a');
	await highlighted('Amsterdam');
	expect(status().textContent).toBe('');

	// So does Escape closing the list.
	await userEvent.keyboard('zz');
	vi.advanceTimersByTime(1400);
	await expect.poll(() => status().textContent).toBe('No region matches.');
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(status().textContent).toBe('');
});

test('the same no-match message is announced again after more typing', async () => {
	await render(ComboboxHarness);
	await tab(field());
	fakeTimers();
	await userEvent.keyboard('zz');
	vi.advanceTimersByTime(1400);
	await expect.poll(() => status().textContent).toBe('No region matches.');
	const texts: string[] = [];
	const observer = new MutationObserver(() => texts.push(status().textContent ?? ''));
	observer.observe(status(), { childList: true, characterData: true, subtree: true });
	onTestFinished(() => observer.disconnect());

	await userEvent.keyboard('z');
	vi.advanceTimersByTime(1400);
	await expect.poll(() => texts).toEqual(['', 'No region matches.']);
});

test('with filter={false} the region ends with the text of the last Empty', async () => {
	await render(ComboboxHarness, { scene: 'results' });
	await tab(field());
	fakeTimers();

	await userEvent.keyboard('z');
	await expect.element(page.getByText('Searching')).toBeVisible();
	vi.advanceTimersByTime(50);
	await expect.element(page.getByText('No region matches.')).toBeVisible();
	vi.advanceTimersByTime(1400);
	await expect.poll(() => status().textContent).toBe('No region matches.');
});

test('the status region with a no-match announced has no axe violations in every theme', async () => {
	await expectNoAxe(ComboboxHarness, [{}], {
		prepare: async () => {
			await tab(field());
			fakeTimers();
			await userEvent.keyboard('zz');
			vi.advanceTimersByTime(1400);
			await expect.poll(() => status().textContent).toBe('No region matches.');
			vi.useRealTimers();
		}
	});
});

test('a custom filter decides which items show', async () => {
	await render(ComboboxHarness, {
		filter: (item, text) => item.label.toLowerCase().startsWith(text.toLowerCase())
	});
	await tab(field());

	await userEvent.keyboard('n');
	expect(shown()).toEqual(['New York']);
	await highlighted('New York');
});

test("typing an item's keyword shows it, though its label does not match", async () => {
	await render(ComboboxHarness);
	await tab(field());

	await userEvent.keyboard('dorv');
	expect(shown()).toEqual(['Montreal']);
	await highlighted('Montreal');
});

test("a custom filter receives each item's keywords, and an empty array for an item without them", async () => {
	const filter = vi.fn<ComboboxFilter>((item, text) =>
		item.keywords.some((keyword) => keyword.toLowerCase().startsWith(text))
	);
	await render(ComboboxHarness, { filter });
	await tab(field());

	await userEvent.keyboard('dorv');
	expect(shown()).toEqual(['Montreal']);
	expect(filter).toHaveBeenCalledWith(
		{ value: 'yul', label: 'Montreal', keywords: ['Dorval'] },
		'dorv'
	);
	expect(filter).toHaveBeenCalledWith({ value: 'nyc', label: 'New York', keywords: [] }, 'dorv');
});

test('with filter={false} the list shows what the consumer renders for the text, highlighting the first result', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { scene: 'results', onValueChange });
	await tab(field());

	await userEvent.keyboard('z');
	await expect.element(page.getByText('No region matches.')).toBeVisible();
	await userEvent.keyboard('{Backspace}y');
	// Montreal does not contain "y": the default filter would hide it.
	await expect.element(option('Montreal')).toBeVisible();
	await highlighted('Montreal');
	expect(shown()).toEqual(['Montreal']);
	await expect.element(page.getByText('No region matches.')).not.toBeInTheDocument();

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveValue('Montreal');
	await expect.element(value()).toHaveTextContent('yul');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('yul');
});

test('with a name the value submits with the form, and a reset puts back the first value', async () => {
	const onValueChange = vi.fn();
	await render(ComboboxHarness, { name: 'region', value: 'ams', items: regions, onValueChange });
	const form = page.getByTestId('form').element() as HTMLFormElement;

	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams');

	await tab(field());
	await userEvent.keyboard('{Control>}a{/Control}sing{Enter}');
	await expect.element(value()).toHaveTextContent('sin');
	await expect.element(field()).toHaveValue('Singapore');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams, sin');

	form.reset();
	await expect.element(value()).toHaveTextContent('ams');
	await expect.element(field()).toHaveValue('Amsterdam');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams, sin, ams');

	// A reset with the first value still chosen leaves its label, even over typed text.
	await userEvent.keyboard('{Control>}a{/Control}x');
	await userEvent.keyboard('{Escape}');
	form.reset();
	await expect.element(field()).toHaveValue('Amsterdam');
	form.reset();
	await expect.element(field()).toHaveValue('Amsterdam');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sin');
});

test('required blocks the submit while empty and the browser focuses the field', async () => {
	await render(ComboboxHarness, { name: 'region', required: true });
	const form = page.getByTestId('form').element() as HTMLFormElement;

	await start().click();
	form.requestSubmit();
	await expect.element(field()).toHaveFocus();
	expect(text(submitted())).toBe('');
	expect(form.checkValidity()).toBe(false);

	// Typed text alone is no value.
	await userEvent.keyboard('ams');
	await userEvent.keyboard('{Escape}');
	expect(form.checkValidity()).toBe(false);
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.element(value()).toHaveTextContent('ams');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams');
});

test('onValueChange and onInputValueChange report only what the user does', async () => {
	const onValueChange = vi.fn();
	const onInputValueChange = vi.fn();
	const { rerender } = await render(ComboboxHarness, {
		value: 'ams',
		items: regions,
		onValueChange,
		onInputValueChange
	});

	await rerender({ value: 'fra' });
	await expect.element(field()).toHaveValue('Frankfurt');
	await expect.element(page.getByTestId('text')).toHaveTextContent('Frankfurt');
	await rerender({ value: '' });
	await expect.element(field()).toHaveValue('');
	await rerender({ open: true });
	await expect.element(listbox()).toBeVisible();
	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onInputValueChange).not.toHaveBeenCalled();
});

test('text the parent writes to inputValue shows in the field and filters the list, until the user leaves', async () => {
	const onValueChange = vi.fn();
	const onInputValueChange = vi.fn();
	const { rerender } = await render(ComboboxHarness, {
		value: 'ams',
		items: regions,
		onValueChange,
		onInputValueChange
	});
	await expect.element(field()).toHaveValue('Amsterdam');

	await rerender({ inputValue: '' });
	await expect.element(field()).toHaveValue('');
	await rerender({ inputValue: 'fr' });
	await expect.element(field()).toHaveValue('fr');
	await expect.element(value()).toHaveTextContent('ams');

	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Frankfurt');
	expect(shown()).toEqual(['Frankfurt']);
	await userEvent.keyboard('{End}a');
	await expect.element(field()).toHaveValue('fra');
	expect(onInputValueChange.mock.calls).toEqual([['fra']]);

	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Amsterdam');
	await expect.element(page.getByTestId('text')).toHaveTextContent('Amsterdam');
	expect(onInputValueChange.mock.calls).toEqual([['fra'], ['Amsterdam']]);

	// A value set from outside puts its label over text the parent wrote.
	await rerender({ inputValue: 'x' });
	await expect.element(field()).toHaveValue('x');
	await rerender({ value: 'fra' });
	await expect.element(field()).toHaveValue('Frankfurt');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('open set on a disabled combobox shows no list, and a disabled field never opens', async () => {
	const onOpenChange = vi.fn();
	await render(ComboboxHarness, { disabled: true, open: true, onOpenChange });

	await expect.element(field()).toBeDisabled();
	await expect.element(field()).toHaveAttribute('aria-expanded', 'false');
	expect(content().query()).toBeNull();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	await press(field());
	await press(page.elementLocator(toggle()));
	expect(content().query()).toBeNull();
	expect(onOpenChange).toHaveBeenCalledOnce();
});

for (const size of ['sm', 'md'] as const) {
	test(`at size ${size} the field is as tall as Input and Button, and the list at least as wide`, async () => {
		await render(ComboboxHarness, { size });
		const fieldBox = page.getByTestId('stage').element().querySelector('[data-slot="combobox"]')!;
		const height = fieldBox.getBoundingClientRect().height;
		const other = page.getByTestId('input').element().closest('[data-slot="input"]');
		expect(height).toBe(other?.getBoundingClientRect().height);
		expect(height).toBe(box(page.getByRole('button', { name: 'Add' })).height);

		await tab(field());
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(listbox()).toBeVisible();
		await expect.element(content()).toHaveAttribute('data-size', size);
		expect(box(content()).width).toBeGreaterThanOrEqual(
			fieldBox.getBoundingClientRect().width - 0.5
		);
		expect(box(content()).top).toBeGreaterThanOrEqual(fieldBox.getBoundingClientRect().bottom);
	});
}

test('the rows look like those of Select: a detail at the end before the check, in tabular numerals', async () => {
	await render(ComboboxHarness);
	await tab(field());
	await userEvent.keyboard('{ArrowUp}');
	const row = option('Singapore 3 zones').element();
	expect(row.classList.contains('palta-list-option')).toBe(true);
	const part = (slot: string) => row.querySelector(`[data-slot="combobox-item-${slot}"]`)!;
	const edges = (slot: string) => part(slot).getBoundingClientRect();
	expect(edges('text').right).toBeLessThanOrEqual(edges('detail').left);
	expect(edges('detail').right).toBeLessThanOrEqual(edges('indicator').left);
	expect(getComputedStyle(part('detail')).fontVariantNumeric).toBe('tabular-nums');
	expect(getComputedStyle(row).paddingInlineStart).toBe(
		getComputedStyle(content().element().querySelector('.palta-list-label')!).paddingInlineStart
	);
});

test('inside a Popover the list renders in a nested layer: choosing keeps the popover open, and Escape closes only the innermost', async () => {
	await render(ComboboxHarness, { inPopover: true });
	const popover = page.getByTestId('popover');
	await expect.element(popover).toBeVisible();
	// The popover scales in; a press while it grows can miss the option it measured.
	await settle(popover.element());
	input().focus();

	await userEvent.keyboard('fr');
	await expect.element(listbox()).toBeVisible();
	await press(option('Frankfurt'));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(popover).toBeVisible();
	await expect.element(field()).toHaveValue('Frankfurt');

	await userEvent.keyboard('{Control>}a{/Control}mon');
	await expect.element(listbox()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(popover).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveValue('Frankfurt');
	await expect.element(popover).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(popover).not.toBeInTheDocument();
});

test('reduced motion opens and closes at once, even with a duration set', async () => {
	await render(ComboboxHarness, { duration: 5000, reducedMotion: true });
	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(ComboboxHarness, { duration: 5000 });
	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(listbox()).toBeVisible();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('on a coarse pointer the options are as tall as the density rows, and the field text is 16px', async (context) => {
	const { container } = await render(ComboboxHarness);
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');

	await tab(field());
	await userEvent.keyboard('{ArrowDown}');
	const row = parseFloat(getComputedStyle(container).getPropertyValue('--palta-row-h'));
	expect(box(option('Amsterdam')).height).toBe(row);
	expect(getComputedStyle(input()).fontSize).toBe('16px');
});

test('the chevron starts with an empty hit area, and with the band of a coarse pointer takes the point above the field', async () => {
	await render(ComboboxHarness);
	const single = toggle() as HTMLElement;
	const hit = single.firstElementChild;
	expect(hit?.getAttribute('data-slot')).toBe('button-hit');
	expect(hit?.textContent).toBe('');
	single.style.setProperty('--palta-button-hit', '44px');
	single.style.setProperty('--palta-button-hit-block', '44px');
	const anchor = single.closest('[data-slot="combobox"]')!.getBoundingClientRect();
	const chevron = single.getBoundingClientRect();
	expect(
		single.contains(document.elementFromPoint(chevron.left + chevron.width / 2, anchor.top - 2)),
		"2px above the field, at the chevron's middle"
	).toBe(true);
});

test('a part outside Combobox.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(ComboboxItem, { value: 'ams' })).rejects.toThrow(
		'Combobox.Item must be inside Combobox.Root'
	);
});

test('an open list has no axe violations, contrast included, in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(ComboboxHarness, {
			theme,
			value: 'fra',
			items: regions
		});
		await tab(field());
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await highlighted('Falkenstein');

		expect((await axe.run(container)).violations).toEqual([]);
		const contrast = await axe.run(content().element(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});
