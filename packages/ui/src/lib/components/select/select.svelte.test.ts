import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, server, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import {
	at,
	focus,
	frame,
	hitsAround,
	parkMouse,
	press,
	start,
	tab
} from '../shared.test.utils.js';
import {
	fieldRing,
	forcedColors,
	line,
	lines,
	outline,
	settle,
	transitions
} from '../style.test.utils.js';
import SelectHarness from './SelectHarness.test.svelte';
import SelectItem from './SelectItem.svelte';
import { content, highlighted, listbox, option, trigger, value } from './select.test.utils.js';

const submitted = () => page.getByTestId('submitted');

const regions = [
	{ value: 'fra', label: 'Frankfurt' },
	{ value: 'nyc', label: 'New York' }
];

const box = (locator: Locator) => locator.element().getBoundingClientRect();
const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(parkMouse);

test('the trigger is a combobox named by its field, showing the placeholder', async () => {
	await render(SelectHarness, { error: 'Pick where the hosts run.', required: true });

	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('data-state', 'closed');
	await expect.element(trigger()).toHaveAttribute('data-placeholder', '');
	await expect.element(trigger()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(trigger()).toHaveAttribute('aria-required', 'true');
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');
	await expect.element(trigger()).toHaveAccessibleDescription(/Where the hosts run/);
	await expect.element(trigger()).toHaveTextContent('Pick a region');
	expect(trigger().element().tagName).toBe('BUTTON');
	expect(trigger().element().getAttribute('type')).toBe('button');
	expect(content().query()).toBeNull();
});

/** The fill, sheen, and shadow of an element, after its transitions end. */
async function look(element: Element) {
	await Promise.all(element.getAnimations().map((animation) => animation.finished));
	const { backgroundColor, backgroundImage, boxShadow } = getComputedStyle(element);
	return { backgroundColor, backgroundImage, boxShadow };
}

/** An element on the stage with the given fill and shadow, to read tokens as computed colors. */
function probe(backgroundColor: string, boxShadow: string) {
	const node = document.createElement('div');
	onTestFinished(() => node.remove());
	page.getByTestId('stage').element().append(node);
	Object.assign(node.style, { backgroundColor, boxShadow });
	return node;
}

test('the trigger is a soft Button with the edge of the Input beside it by default, and a ghost one is transparent and as wide as its label', async () => {
	const { rerender } = await render(SelectHarness, { value: 'fra', items: regions });
	// The Input in the row fills the width it can, which would leave none to a ghost label.
	const input = page.getByTestId('input').element().closest('[data-slot="input"]') as HTMLElement;
	input.style.inlineSize = '5rem';
	const node = trigger().element();
	expect(node.classList.contains('palta-button')).toBe(true);
	await expect.element(trigger()).toHaveAttribute('data-variant', 'soft');
	// The Input's border as a 1px inset ring, under a clear top line, then the Input's own shadow.
	const field = await look(input);
	const edge = getComputedStyle(input).borderTopColor;
	const soft = probe(
		'var(--palta-color-control-fill)',
		`inset 0 1px 0 0 transparent, inset 0 0 0 1px ${edge}, ${field.boxShadow}`
	);
	expect(await look(node)).toEqual(await look(soft));
	const width = box(trigger()).width;

	await rerender({ variant: 'ghost' });
	await expect.element(trigger()).toHaveAttribute('data-variant', 'ghost');
	expect(await look(node)).toEqual({
		backgroundColor: 'rgba(0, 0, 0, 0)',
		backgroundImage: 'none',
		boxShadow: 'none'
	});
	expect(box(trigger()).width).toBeLessThan(width);
	const value = node.querySelector('[data-slot="select-value"]') as HTMLElement;
	expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
});

test('a hovered soft trigger has the edge of a hovered Input', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(SelectHarness);
	const input = page.getByTestId('input').element().closest('[data-slot="input"]') as HTMLElement;
	const node = trigger().element();

	await userEvent.hover(input);
	await settle(input);
	const edge = getComputedStyle(input).borderTopColor;
	await userEvent.hover(node);
	expect(node.matches(':hover')).toBe(true);
	await settle(node);
	expect(getComputedStyle(node).boxShadow).toContain(edge);
});

test('the trigger has aria-haspopup="listbox", and while open takes the look of an open Button', async () => {
	await render(SelectHarness);
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'listbox');
	const node = trigger().element();
	const closed = await look(node);
	const open = probe('var(--palta-color-control-fill-hover)', 'var(--palta-shadow-pressed)');

	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	const opened = await look(node);
	expect(opened).not.toEqual(closed);
	expect(opened).toEqual({ ...(await look(open)), backgroundImage: 'none' });
	expect(getComputedStyle(node).scale).toBe('none');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(await look(node)).toEqual(closed);
});

test('a held press on the trigger keeps its size', async () => {
	await render(SelectHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const node = trigger().element();

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(listbox()).toBeVisible();
	await settle(node);
	expect(getComputedStyle(node).scale).toBe('none');
});

test('every trigger has the focus ring of the field next to it', async () => {
	const { rerender } = await render(SelectHarness);
	const node = trigger().element();
	const input = page.getByRole('textbox', { name: 'Host' });

	await tab(trigger());
	const soft = outline(node);
	await userEvent.tab();
	await expect.element(input).toHaveFocus();
	const field = outline(input.element().parentElement!);
	expect(soft).toEqual(field);

	await rerender({ variant: 'ghost' });
	await tab(trigger());
	expect(outline(node)).toEqual(field);
});

test('an invalid trigger has a danger edge, and a danger focus ring', async () => {
	const { rerender } = await render(SelectHarness, { error: 'Pick where the hosts run.' });
	const node = trigger().element();
	const edge = getComputedStyle(node, '::before');
	expect(edge.content).toBe('""');
	const danger = probe('', 'inset 0 0 0 1px var(--palta-color-status-danger)');
	expect(edge.boxShadow).toBe(getComputedStyle(danger).boxShadow);

	await tab(trigger());
	const ring = fieldRing('var(--palta-color-focus-danger)', node);
	expect(outline(node)).toEqual(ring);

	await rerender({ variant: 'ghost' });
	expect(getComputedStyle(node).outlineColor).toBe(ring[3]);
});

test('Enter opens the list, named by the field label, with focus kept on the trigger and the first enabled option highlighted', async () => {
	const onOpenChange = vi.fn();
	await render(SelectHarness, { onOpenChange });
	await tab(trigger());

	await userEvent.keyboard('{Enter}');
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).toHaveFocus();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);
	await expect.element(content()).toHaveAttribute('data-slot', 'select-content');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await highlighted('Amsterdam');
	await expect.element(listbox()).toHaveAccessibleName('Region');
	expect(box(content()).top).toBeGreaterThanOrEqual(box(trigger()).bottom);
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('Space, ArrowDown, ArrowUp, and Alt+ArrowDown open the list', async () => {
	await render(SelectHarness);
	await tab(trigger());

	for (const key of [' ', '{ArrowDown}', '{ArrowUp}', '{Alt>}{ArrowDown}{/Alt}']) {
		await userEvent.keyboard(key);
		await expect.element(listbox()).toBeVisible();
		await highlighted('Amsterdam');
		await userEvent.keyboard('{Escape}');
		await expect.element(content()).not.toBeInTheDocument();
	}
});

test('with a value and items the trigger shows its label before opening, and opening highlights its option with a check', async () => {
	await render(SelectHarness, { value: 'fra', items: regions });

	await expect.element(trigger()).toHaveTextContent('Frankfurt');
	await expect.element(trigger()).not.toHaveAttribute('data-placeholder');
	expect(content().query()).toBeNull();
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('Frankfurt');
	await expect.element(option('Frankfurt')).toHaveAttribute('aria-selected', 'true');
	await expect.element(option('Frankfurt')).toHaveAttribute('data-state', 'checked');
	await expect.element(option('Amsterdam')).toHaveAttribute('aria-selected', 'false');
	const check = (name: string) =>
		option(name).element().querySelector('[data-slot="select-item-indicator"] svg');
	expect(check('Frankfurt')).not.toBeNull();
	expect(check('Amsterdam')).toBeNull();
});

test('without items the trigger shows the value until its item has mounted, then its label', async () => {
	await render(SelectHarness, { value: 'fra' });

	await expect.element(trigger()).toHaveTextContent('fra');
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('Frankfurt');
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveTextContent('Frankfurt');
});

test('a detail sits at the end of its row before the check, and stays out of the label', async () => {
	await render(SelectHarness);
	await tab(trigger());
	await userEvent.keyboard('{Enter}{End}{Enter}');
	await expect.element(trigger()).toHaveTextContent('Singapore');
	expect(text(trigger())).toBe('Singapore');

	await userEvent.keyboard('{Enter}');
	const row = option('Singapore 3 zones').element();
	const part = (slot: string) => row.querySelector(`[data-slot="select-item-${slot}"]`)!;
	const edges = (slot: string) => part(slot).getBoundingClientRect();
	expect(edges('text').right).toBeLessThanOrEqual(edges('detail').left);
	expect(edges('detail').right).toBeLessThanOrEqual(edges('indicator').left);
	expect(getComputedStyle(part('detail')).fontVariantNumeric).toBe('tabular-nums');
});

test('the arrow keys move the highlight, skip a disabled option, and stop at both ends; Home and End jump', async () => {
	await render(SelectHarness);
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('Amsterdam');

	await userEvent.keyboard('{ArrowUp}');
	await highlighted('Amsterdam');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Frankfurt');
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await highlighted('Montreal');
	await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
	await highlighted('Amsterdam');
	await userEvent.keyboard('{End}');
	await highlighted('Singapore 3 zones');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Singapore 3 zones');
	await userEvent.keyboard('{Home}');
	await highlighted('Amsterdam');
	await expect.element(trigger()).toHaveFocus();
});

test('PageDown and PageUp move the highlight ten options, and stop at the ends', async () => {
	await render(SelectHarness, { scene: 'long' });
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('Size 01');

	await userEvent.keyboard('{PageDown}');
	await highlighted('Size 11');
	await userEvent.keyboard('{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}');
	await highlighted('Size 60');
	await userEvent.keyboard('{PageUp}');
	await highlighted('Size 50');
	const list = content().element();
	expect(box(option('Size 50')).top).toBeGreaterThanOrEqual(list.getBoundingClientRect().top);

	// Opened by a pointer with no value, nothing is highlighted, and PageDown starts at the top.
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await press(trigger());
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{PageDown}');
	await highlighted('Size 01');
});

test('Enter and Space choose the highlighted option, close the list, and keep focus on the trigger', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { onValueChange });
	await tab(trigger());

	await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveTextContent('Frankfurt');
	await expect.element(value()).toHaveTextContent('fra');
	await expect.element(trigger()).toHaveFocus();

	await userEvent.keyboard(' ');
	await highlighted('Frankfurt');
	await userEvent.keyboard('{ArrowDown} ');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('fsn');
	await expect.element(trigger()).toHaveTextContent('Falkenstein');
	expect(onValueChange.mock.calls).toEqual([['fra'], ['fsn']]);
});

test('Escape closes the list without changing the value', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { value: 'ams', onValueChange });
	await tab(trigger());

	await userEvent.keyboard('{Enter}{ArrowDown}{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await expect.element(value()).toHaveTextContent('ams');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('the keys that end an input method composition neither open, choose, nor close', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { value: 'fra', onValueChange });
	await tab(trigger());
	const composing = async (keys: string[]) => {
		for (const as of ['safari', 'composing'] as const) {
			for (const key of keys) {
				const event = composingKeydown(trigger().element(), key, as);
				expect.soft(event.defaultPrevented, `${as} ${key}`).toBe(false);
			}
		}
		await frame();
	};

	await composing(['Enter', ' ', 'ArrowDown']);
	expect(content().query()).toBeNull();

	await userEvent.keyboard('{Enter}{ArrowDown}');
	await highlighted('Falkenstein');
	await composing(['Enter', 'Escape']);
	await expect.element(listbox()).toBeVisible();
	await highlighted('Falkenstein');
	await expect.element(value()).toHaveTextContent('fra');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('Tab closes the list without changing the value and moves focus on from the trigger', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { value: 'ams', onValueChange });
	await tab(trigger());

	await userEvent.keyboard('{Enter}{ArrowDown}');
	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('textbox', { name: 'Host' })).toHaveFocus();
	await expect.element(value()).toHaveTextContent('ams');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('a press on the trigger opens the list and focuses the trigger; a second press closes it', async () => {
	await render(SelectHarness);
	const focused = vi.spyOn(HTMLElement.prototype, 'focus');
	onTestFinished(() => {
		focused.mockRestore();
	});

	await press(trigger());
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).toHaveFocus();
	// Without the keyboard focus ring.
	expect(focused).toHaveBeenCalledWith({ preventScroll: true, focusVisible: false });

	await press(trigger());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await expect.element(value()).toHaveTextContent('none');
});

test('the pointer highlights the option under it, and a click chooses it and keeps focus on the trigger', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { onValueChange });
	await press(trigger());
	await expect.element(listbox()).toBeVisible();
	// Opened by a pointer with no value, the list highlights nothing until the pointer or a key.
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');

	await commands.mouse({ to: at(option('New York')) });
	await highlighted('New York');
	await commands.mouse({ to: at(option('Dublin')) });
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');

	await press(option('New York'));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('nyc');
	await expect.element(trigger()).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('nyc');
});

test('over a disabled option the arrow keys go on from it', async () => {
	await render(SelectHarness);
	await press(trigger());
	await expect.element(listbox()).toBeVisible();

	await commands.mouse({ to: at(option('Dublin')) });
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Frankfurt');

	await commands.mouse({ to: at(option('Amsterdam')) });
	await highlighted('Amsterdam');
	await commands.mouse({ to: at(option('Dublin')) });
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');
	await userEvent.keyboard('{ArrowUp}');
	await highlighted('Amsterdam');
});

test('a press on the trigger dragged onto an option and released there chooses it', async () => {
	await render(SelectHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(listbox()).toBeVisible();
	await commands.mouse({ to: at(option('Amsterdam')) });
	await commands.mouse({ to: at(option('Montreal')), button: 'up' });

	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('yul');
	await expect.element(trigger()).toHaveFocus();
});

test('the release of the opening press chooses nothing, on the trigger or outside the list', async () => {
	await render(SelectHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await commands.mouse({ button: 'up' });
	await expect.element(listbox()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(listbox()).toBeVisible();
	await commands.mouse({ to: at(start()), button: 'up' });
	await expect.element(listbox()).toBeVisible();
	await expect.element(value()).toHaveTextContent('none');
});

test('once a press on the trigger or in the list ends, a Control press on the trigger released on an option chooses nothing', async () => {
	await render(SelectHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));
	onTestFinished(() => userEvent.keyboard('{/Control}'));
	// The trigger ignores a Control press, so only an earlier press could make its release choose.
	const controlDrag = async () => {
		await userEvent.keyboard('{Control>}');
		await commands.mouse({ to: at(trigger()), button: 'down' });
		await commands.mouse({ to: at(option('Montreal')), button: 'up' });
		await userEvent.keyboard('{/Control}');
		await expect.element(value()).toHaveTextContent('none');
		await expect.element(listbox()).toBeVisible();
	};
	await press(trigger());
	await expect.element(listbox()).toBeVisible();
	await controlDrag();

	await press(option('Dublin'));
	await controlDrag();
});

test('a press outside closes the list without changing the value, and focus goes where it lands', async () => {
	const onOpenChange = vi.fn();
	await render(SelectHarness, { value: 'ams', onOpenChange });
	await press(trigger());
	await expect.element(listbox()).toBeVisible();

	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
	await expect.element(value()).toHaveTextContent('ams');
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('a disabled option is shown but not chosen', async () => {
	await render(SelectHarness);
	await press(trigger());

	await expect.element(option('Dublin')).toHaveAttribute('aria-disabled', 'true');
	await expect.element(option('Dublin')).toHaveAttribute('data-disabled', '');
	await press(option('Dublin'));
	await expect.element(listbox()).toBeVisible();
	await expect.element(value()).toHaveTextContent('none');
});

test('open set on a disabled select shows no list and goes back to false', async () => {
	const onOpenChange = vi.fn();
	await render(SelectHarness, { disabled: true, open: true, onOpenChange });

	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	expect(content().query()).toBeNull();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('disabling a select closes its open list', async () => {
	const { rerender } = await render(SelectHarness);
	await press(trigger());
	await expect.element(listbox()).toBeVisible();

	await rerender({ disabled: true });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');
});

test('a disabled select never opens', async () => {
	const onOpenChange = vi.fn();
	await render(SelectHarness, { disabled: true, onOpenChange });

	await expect.element(trigger()).toBeDisabled();
	await press(trigger());
	(trigger().element() as HTMLElement).click();
	focus(trigger());
	await userEvent.keyboard('{ArrowDown}');
	await userEvent.keyboard('a');
	expect(content().query()).toBeNull();
	expect(onOpenChange).not.toHaveBeenCalled();
});

/** A touch tap, as synthetic events: the pointer events and the click that follows. */
function tap(node: Element) {
	node.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
	node.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
	node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
}

/** A touch on the trigger that the browser cancels, as when it turns into a scroll. */
function cancelledTouch(node: Element) {
	node.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
	node.dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch', bubbles: true }));
}

test('a tap opens the list on its click, and a tap on an option chooses it', async () => {
	await render(SelectHarness);

	tap(trigger().element());
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).toHaveFocus();

	tap(option('Frankfurt').element());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('fra');
});

test('after a cancelled touch, a click on the field label focuses the trigger without opening the list', async () => {
	await render(SelectHarness);

	cancelledTouch(trigger().element());
	await page.getByText('Region', { exact: true }).click();
	await expect.element(trigger()).toHaveFocus();
	await frame();
	expect(content().query()).toBeNull();
});

test('after a cancelled touch, Space opens the list and it stays open', async () => {
	await render(SelectHarness);
	focus(trigger());

	cancelledTouch(trigger().element());
	await userEvent.keyboard(' ');
	await expect.element(listbox()).toBeVisible();
	await frame();
	expect(content().element().getAttribute('data-state')).toBe('open');
});

test('after a cancelled touch, a tap still opens and closes the list', async () => {
	await render(SelectHarness);

	cancelledTouch(trigger().element());
	tap(trigger().element());
	await expect.element(listbox()).toBeVisible();
	tap(trigger().element());
	await expect.element(content()).not.toBeInTheDocument();
});

test('a click on the field label focuses the trigger without opening the list', async () => {
	await render(SelectHarness);

	await page.getByText('Region', { exact: true }).click();
	await expect.element(trigger()).toHaveFocus();
	expect(content().query()).toBeNull();
});

test('with a name the value submits with the form, and a reset puts back the first value', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { name: 'region', value: 'ams', onValueChange });
	const form = page.getByTestId('form').element() as HTMLFormElement;

	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams');

	await tab(trigger());
	await userEvent.keyboard('{Enter}{End}{Enter}');
	await expect.element(value()).toHaveTextContent('sin');
	await expect.element(trigger()).toHaveTextContent('Singapore');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams, sin');

	form.reset();
	await expect.element(value()).toHaveTextContent('ams');
	await expect.element(trigger()).toHaveTextContent('Amsterdam');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams, sin, ams');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sin');
});

test('required blocks the submit while empty and the browser focuses the trigger', async () => {
	await render(SelectHarness, { name: 'region', required: true });
	const form = page.getByTestId('form').element() as HTMLFormElement;

	// Firefox does not focus a hidden form input it already reported as invalid.
	const attempts = server.browser === 'firefox' ? 1 : 2;
	for (let attempt = 0; attempt < attempts; attempt++) {
		await start().click();
		form.requestSubmit();
		await expect.element(trigger()).toHaveFocus();
	}
	expect(text(submitted())).toBe('');
	expect(form.checkValidity()).toBe(false);

	await userEvent.keyboard('{Enter}{Enter}');
	await expect.element(value()).toHaveTextContent('ams');
	form.requestSubmit();
	await expect.element(submitted()).toHaveTextContent('ams');
});

test('onValueChange reports only what the user chooses', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(SelectHarness, {
		value: 'ams',
		items: regions,
		onValueChange
	});

	await rerender({ value: 'nyc' });
	await expect.element(trigger()).toHaveTextContent('New York');
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('New York');
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();

	await rerender({ value: '' });
	await expect.element(trigger()).toHaveTextContent('Pick a region');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('open is bindable both ways', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(SelectHarness, { onOpenChange });

	await rerender({ open: true });
	await expect.element(listbox()).toBeVisible();
	await highlighted('Amsterdam');
	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('a list closed by open leaves nothing highlighted for the next pointer open', async () => {
	const { rerender } = await render(SelectHarness);

	await rerender({ open: true });
	await highlighted('Amsterdam');
	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();

	await press(trigger());
	await expect.element(listbox()).toBeVisible();
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');
	expect(content().element().querySelector('[data-highlighted]')).toBeNull();
});

test('in a long list shorter than 20rem, opening scrolls the selected option to the middle of the list, and only the list scrolls', async () => {
	const { innerWidth: width, innerHeight: height } = window;
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(width, 300);
	await render(SelectHarness, { scene: 'long', value: 'size-30' });
	const scrolled = document.scrollingElement?.scrollTop;
	await tab(trigger());

	await userEvent.keyboard('{Enter}');
	await highlighted('Size 30');
	const list = content().element() as HTMLElement;
	const rect = list.getBoundingClientRect();
	expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
	expect(rect.height).toBeLessThan(
		20 * parseFloat(getComputedStyle(document.documentElement).fontSize)
	);
	expect(list.scrollTop).toBeGreaterThan(0);
	expect(rect.bottom).toBeLessThanOrEqual(innerHeight - 8 + 0.5);
	const item = box(option('Size 30'));
	const middle = rect.top + list.clientTop + list.clientHeight / 2;
	expect(Math.abs((item.top + item.bottom) / 2 - middle)).toBeLessThanOrEqual(1);
	expect(document.scrollingElement?.scrollTop).toBe(scrolled);

	await userEvent.keyboard('{End}');
	await highlighted('Size 60');
	expect(box(option('Size 60')).bottom).toBeLessThanOrEqual(list.getBoundingClientRect().bottom);
	expect(document.scrollingElement?.scrollTop).toBe(scrolled);
});

for (const size of ['sm', 'md'] as const) {
	test(`at size ${size} the trigger is as tall as Input and Button, and the list at least as wide`, async () => {
		await render(SelectHarness, { size });
		const height = box(trigger()).height;
		const input = page.getByTestId('input').element().closest('[data-slot="input"]');
		expect(height).toBe(input?.getBoundingClientRect().height);
		expect(height).toBe(box(page.getByRole('button', { name: 'Add' })).height);
		expect(box(trigger()).top).toBe(input?.getBoundingClientRect().top);

		await tab(trigger());
		await userEvent.keyboard('{Enter}');
		await expect.element(listbox()).toBeVisible();
		await expect.element(content()).toHaveAttribute('data-size', size);
		expect(box(content()).width).toBeGreaterThanOrEqual(box(trigger()).width - 0.5);
	});
}

test('the list text follows a size change of the open trigger', async () => {
	const { rerender } = await render(SelectHarness, { open: true });
	await expect.element(content()).toHaveAttribute('data-size', 'md');

	await rerender({ size: 'sm' });
	await expect.element(content()).toHaveAttribute('data-size', 'sm');
});

test('reduced motion opens and closes at once, even with a duration set', async () => {
	await render(SelectHarness, { duration: 5000, reducedMotion: true });
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(listbox()).toBeVisible();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(SelectHarness, { duration: 5000 });
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(listbox()).toBeVisible();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('on a coarse pointer the options are as tall as the density rows', async (context) => {
	const { container } = await render(SelectHarness);
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);

	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	const row = parseFloat(getComputedStyle(container).getPropertyValue('--palta-row-h'));
	expect(box(option('Amsterdam')).height).toBe(row);
});

test('with the 44px hit area of a coarse pointer the trigger takes the pointer 44px tall over its own width, md and sm', async () => {
	const { rerender } = await render(SelectHarness);
	for (const [size, hit, miss] of [
		['md', 5, 7],
		['sm', 7, 9]
	] as const) {
		await rerender({ size });
		const node = trigger().element() as HTMLElement;
		node.style.setProperty('--palta-button-hit', '44px');

		expect(box(trigger()).height).toBe(size === 'md' ? 32 : 28);
		expect(hitsAround(node, hit), `${size}, ${hit}px out`).toMatchObject({
			top: true,
			bottom: true
		});
		expect(hitsAround(node, miss), `${size}, ${miss}px out`).toMatchObject({
			top: false,
			bottom: false
		});
		expect(hitsAround(node, 1), `${size}, 1px past the inline ends`).toMatchObject({
			right: false,
			left: false
		});
	}
});

test('under a fine pointer a small trigger takes the pointer on its box only', async () => {
	await render(SelectHarness, { size: 'sm' });
	const node = trigger().element();

	expect(hitsAround(node, 1).top, '1px above').toBe(false);
});

test('in a dialog the list renders inside it, and Escape closes only the list', async () => {
	await render(SelectHarness, { inDialog: true });
	const dialog = page.getByTestId('dialog');
	focus(trigger());

	await userEvent.keyboard('{Enter}');
	await expect.element(listbox()).toBeVisible();
	expect(dialog.element().contains(content().element())).toBe(true);
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(dialog).toBeVisible();
	await expect.element(trigger()).toHaveFocus();
});

test('the list sets the direction of the root only when the root has one', async () => {
	const { rerender } = await render(SelectHarness, { open: true });
	await expect.element(listbox()).toBeVisible();
	await expect.element(content()).not.toHaveAttribute('dir');

	await rerender({ dir: 'rtl' });
	await expect.element(content()).toHaveAttribute('dir', 'rtl');
});

test('a part outside Select.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(SelectItem, { value: 'ams' })).rejects.toThrow(
		'Select.Item must be inside Select.Root'
	);
});

test('an open list has no axe violations, contrast included, in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(SelectHarness, { theme, value: 'fra' });
		await tab(trigger());
		await userEvent.keyboard('{Enter}{ArrowDown}');
		await highlighted('Falkenstein');

		expect((await axe.run(container)).violations).toEqual([]);
		const contrast = await axe.run(content().element(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});

test('in forced colors an invalid trigger draws a second 1px CanvasText line inside its edge', async (context) => {
	const system = await forcedColors(context);
	await render(SelectHarness, { error: 'Pick where the hosts run.' });
	const node = trigger().element();

	expect(outline(node, '::before')).toEqual(line(system('CanvasText'), '-2px'));
});

test('in forced colors a hovered trigger has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(SelectHarness);

	await userEvent.hover(trigger());
	expect(trigger().element().matches(':hover')).toBe(true);
	expect(lines(trigger().element())).toContainEqual(line(system('Highlight')));
});
