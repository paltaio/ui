import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DropdownMenuHarness from './DropdownMenuHarness.test.svelte';
import DropdownMenuItem from './DropdownMenuItem.svelte';

const trigger = () => page.getByRole('button', { name: 'Actions' });
const menu = (name = 'Actions') => page.getByRole('menu', { name });
const content = () => page.getByTestId('content');
const sub = () => page.getByTestId('sub');
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
const checkbox = (name: string) => page.getByRole('menuitemcheckbox', { name });
const radio = (name: string) => page.getByRole('menuitemradio', { name });
const chosen = () => page.getByTestId('chosen');
const state = () => page.getByTestId('state');
const start = () => page.getByRole('textbox', { name: 'Start' });

const at = (locator: Locator, x = 0.5, y = 0.5) => ({ selector: locator.selector, x, y });
const box = (locator: Locator) => locator.element().getBoundingClientRect();
const text = (locator: Locator) =>
	(locator.element().textContent ?? '').replace(/\s+/g, ' ').trim();

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
async function press(locator: Locator, x = 0.5, y = 0.5) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: at(locator, x, y), button: 'down' });
	await commands.mouse({ button: 'up' });
}

/** Moves focus from the first field to the trigger. */
async function tab() {
	await start().click();
	await userEvent.tab();
	await expect.element(trigger()).toHaveFocus();
}

/** Opens the menu from the keyboard, with its first item focused. */
async function open() {
	await tab();
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
}

const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	if (start().query()) await commands.mouse({ to: at(start()) });
});

const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);

/** The running transitions of the content, paused, once it started them. */
async function running(node: Element) {
	await expect.poll(() => transitions(node).length).toBe(2);
	const list = transitions(node);
	for (const transition of list) transition.pause();
	return list;
}

/** Puts paused transitions at a fraction of their duration. */
function seek(list: Animation[], fraction: number) {
	for (const transition of list) {
		transition.currentTime = Number(transition.effect?.getComputedTiming().duration) * fraction;
	}
}

const finish = (list: Animation[]) => {
	for (const transition of list) transition.finish();
};

const opacity = (element: Element) => Number(getComputedStyle(element).opacity);
const scale = (element: Element) => {
	const value = getComputedStyle(element).scale;
	return value === 'none' ? 1 : parseFloat(value);
};

test('the trigger is a menu button, and Enter opens the menu with its first item focused', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { onOpenChange });

	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'menu');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('data-state', 'closed');
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');
	expect(content().query()).toBeNull();

	await open();
	const node = content().element();
	await expect.element(menu()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('aria-controls', node.id);
	await expect.element(trigger()).toHaveAttribute('data-state', 'open');
	await expect.element(content()).toHaveAttribute('data-slot', 'dropdown-menu-content');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(content()).toHaveAttribute('data-side', 'bottom');
	expect(node.getBoundingClientRect().top).toBeGreaterThanOrEqual(box(trigger()).bottom);
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('Space opens the menu with its first item focused', async () => {
	await render(DropdownMenuHarness);
	await tab();

	await userEvent.keyboard(' ');
	await expect.element(item('Pin')).toHaveFocus();
});

test('ArrowDown on the trigger opens the menu at its first item, ArrowUp at its last', async () => {
	await render(DropdownMenuHarness);
	await tab();

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(item('Pin')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	await userEvent.keyboard('{ArrowUp}');
	await expect.element(item('Delete...')).toHaveFocus();
});

test('without to, the content renders at the end of document.body', async () => {
	await render(DropdownMenuHarness, { into: 'default' });
	await open();

	expect(content().element().parentElement).toBe(document.body);
});

test('a press on the trigger opens the menu with focus on the menu, and a second press closes it', async () => {
	await render(DropdownMenuHarness);

	await press(trigger());
	await expect.element(menu()).toBeVisible();
	await expect.element(menu()).toHaveFocus();

	await press(trigger());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(text(chosen())).toBe('');
});

test('the release of the opening press chooses nothing, on the trigger or outside the menu', async () => {
	await render(DropdownMenuHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(menu()).toBeVisible();
	await commands.mouse({ button: 'up' });
	await expect.element(menu()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(menu()).toBeVisible();
	await commands.mouse({ to: at(start()), button: 'up' });
	await expect.element(menu()).toBeVisible();
	expect(text(chosen())).toBe('');
});

test('a press on the trigger dragged onto an item and released there chooses it', async () => {
	await render(DropdownMenuHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(menu()).toBeVisible();
	await commands.mouse({ to: at(item('Pin')) });
	await expect.element(item('Pin')).toHaveFocus();
	await commands.mouse({ to: at(item('Archive')), button: 'up' });

	await expect.element(chosen()).toHaveTextContent('Archive');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('a press outside closes the menu and focus goes where it lands; a press that starts inside does not close it', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { onOpenChange });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await press(trigger());
	await expect.element(menu()).toBeVisible();

	await commands.mouse({ to: at(page.getByText('Columns')), button: 'down' });
	await commands.mouse({ to: at(start()), button: 'up' });
	await expect.element(menu()).toBeVisible();

	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	expect(text(chosen())).toBe('');
});

test('Escape closes the menu and returns focus to the trigger', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { onOpenChange });
	await open();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
});

test('Tab closes the menu and moves on from the trigger, and Shift+Tab moves back from it', async () => {
	await render(DropdownMenuHarness);
	await open();

	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();

	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
});

test('the arrow keys move focus through the items, wrap at both ends, and skip a disabled item', async () => {
	await render(DropdownMenuHarness);
	await open();

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(item('Rename')).toHaveFocus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(item('Archive')).toHaveFocus();
	await expect.element(item('Restart')).toBeVisible();
	await expect.element(item('Restart')).toHaveAttribute('aria-disabled', 'true');

	await userEvent.keyboard('{ArrowUp}');
	await expect.element(item('Rename')).toHaveFocus();
	await userEvent.keyboard('{ArrowUp}{ArrowUp}');
	await expect.element(item('Delete...')).toHaveFocus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(item('Pin')).toHaveFocus();
});

test('Home and End move focus to the first and last items', async () => {
	await render(DropdownMenuHarness);
	await open();

	await userEvent.keyboard('{End}');
	await expect.element(item('Delete...')).toHaveFocus();
	await userEvent.keyboard('{Home}');
	await expect.element(item('Pin')).toHaveFocus();
});

test('typing moves focus to the next item that starts with the letters typed, which start over after a pause', async () => {
	await render(DropdownMenuHarness);
	await open();
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

	// Restart is disabled, so r skips it; r again goes on to the next item starting with it.
	await userEvent.keyboard('r');
	await expect.element(item('Rename')).toHaveFocus();
	await userEvent.keyboard('r');
	await expect.element(checkbox('Region')).toHaveFocus();

	vi.advanceTimersByTime(500);
	await userEvent.keyboard('re');
	await expect.element(item('Rename')).toHaveFocus();
	await userEvent.keyboard('g');
	await expect.element(checkbox('Region')).toHaveFocus();

	vi.advanceTimersByTime(499);
	await userEvent.keyboard('n');
	await expect.element(checkbox('Region')).toHaveFocus();
	vi.advanceTimersByTime(500);
	await userEvent.keyboard('n');
	await expect.element(radio('Name')).toHaveFocus();
});

test('typing matches ignoring case and diacritics', async () => {
	await render(DropdownMenuHarness);
	await open();

	const key = new KeyboardEvent('keydown', { key: 'Á', bubbles: true, cancelable: true });
	document.activeElement?.dispatchEvent(key);
	await expect.element(item('Archive')).toHaveFocus();
});

test('the pointer moves focus to the item under it, and over a disabled item the menu keeps focus', async () => {
	await render(DropdownMenuHarness);
	await open();

	await commands.mouse({ to: at(item('Archive')) });
	await expect.element(item('Archive')).toHaveFocus();
	await commands.mouse({ to: at(item('Restart')) });
	await expect.element(menu()).toHaveFocus();
	await commands.mouse({ to: at(item('Rename')) });
	await expect.element(item('Rename')).toHaveFocus();
});

test('choosing an item calls onSelect and closes the menu, unless onSelect prevents it', async () => {
	const { rerender } = await render(DropdownMenuHarness);
	await press(trigger());

	await item('Pin').click();
	await expect.element(chosen()).toHaveTextContent('Pin');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();

	await rerender({ keepOpen: true });
	await userEvent.keyboard('{Enter}');
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.element(chosen()).toHaveTextContent('Pin, Rename');
	await expect.element(menu()).toBeVisible();
	await expect.element(item('Rename')).toHaveFocus();
	await item('Rename').click();
	await expect.element(chosen()).toHaveTextContent('Pin, Rename, Rename');
	await expect.element(menu()).toBeVisible();
});

test('a disabled item chooses nothing', async () => {
	await render(DropdownMenuHarness);
	await open();

	await press(item('Restart'));
	await expect.element(menu()).toBeVisible();
	expect(text(chosen())).toBe('');
});

test('a link item is an anchor that follows its href when chosen', async () => {
	await render(DropdownMenuHarness);
	onTestFinished(() => history.replaceState(null, '', location.pathname + location.search));
	await open();

	const link = item('Open console');
	expect(link.element().tagName).toBe('A');
	await expect.element(link).toHaveAttribute('href', '#console');
	focus(link);
	await userEvent.keyboard('{Enter}');
	await expect.element(chosen()).toHaveTextContent('Open console');
	await expect.poll(() => location.hash).toBe('#console');
	await expect.element(content()).not.toBeInTheDocument();
});

test('a checkbox item toggles aria-checked; Space keeps the menu open, Enter and a click close it', async () => {
	await render(DropdownMenuHarness);
	const columns = page.getByTestId('columns');
	await open();
	await expect.element(checkbox('Status')).toHaveAttribute('aria-checked', 'true');
	await expect.element(checkbox('Region')).toHaveAttribute('aria-checked', 'false');
	await expect.element(checkbox('Region')).toHaveAttribute('data-state', 'unchecked');

	focus(checkbox('Region'));
	await userEvent.keyboard(' ');
	await expect.element(checkbox('Region')).toHaveAttribute('aria-checked', 'true');
	await expect.element(checkbox('Region')).toHaveAttribute('data-state', 'checked');
	await expect.poll(() => text(columns)).toBe('status region');
	await expect.element(menu()).toBeVisible();

	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.poll(() => text(columns)).toBe('status');

	await userEvent.keyboard('{Enter}');
	await checkbox('Status').click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.poll(() => text(columns)).toBe('');
});

test('a radio item checks its value in the group, with aria-checked on each item', async () => {
	await render(DropdownMenuHarness);
	const sort = page.getByTestId('sort');
	await open();
	await expect.element(radio('Name')).toHaveAttribute('aria-checked', 'true');
	await expect.element(radio('Created')).toHaveAttribute('aria-checked', 'false');

	focus(radio('Created'));
	await userEvent.keyboard(' ');
	await expect.element(radio('Created')).toHaveAttribute('aria-checked', 'true');
	await expect.element(radio('Name')).toHaveAttribute('aria-checked', 'false');
	await expect.element(sort).toHaveTextContent('created');
	await expect.element(menu()).toBeVisible();

	await radio('Name').click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(sort).toHaveTextContent('name');
});

test('a label names the group it is in', async () => {
	await render(DropdownMenuHarness);
	await open();

	const columns = page.getByRole('group', { name: 'Columns' });
	await expect.element(columns).toBeVisible();
	expect(columns.element().contains(checkbox('Region').element())).toBe(true);
	const sorting = page.getByRole('group', { name: 'Sort by' });
	expect(sorting.element().contains(radio('Created').element())).toBe(true);
	await expect
		.element(content().getByRole('separator').first())
		.toHaveAttribute('data-slot', 'dropdown-menu-separator');
});

test('ArrowRight and Enter open the submenu at its first item; ArrowLeft and Escape close it back to its trigger', async () => {
	await render(DropdownMenuHarness);
	await open();
	const moveTo = item('Move to group');
	await expect.element(moveTo).toHaveAttribute('aria-haspopup', 'menu');
	await expect.element(moveTo).toHaveAttribute('aria-expanded', 'false');

	focus(moveTo);
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(menu('Move to group')).toBeVisible();
	await expect.element(item('storefront')).toHaveFocus();
	await expect.element(moveTo).toHaveAttribute('aria-expanded', 'true');
	await expect.element(moveTo).toHaveAttribute('aria-controls', sub().element().id);
	await expect.element(moveTo).toHaveAttribute('data-state', 'open');
	expect(box(sub()).left).toBeGreaterThanOrEqual(box(moveTo).right);
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(item('billing-api')).toHaveFocus();

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(sub()).not.toBeInTheDocument();
	await expect.element(moveTo).toHaveFocus();
	await expect.element(menu()).toBeVisible();

	await userEvent.keyboard('{Enter}');
	await expect.element(item('storefront')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(sub()).not.toBeInTheDocument();
	await expect.element(moveTo).toHaveFocus();
	await expect.element(menu()).toBeVisible();

	// In the top-level menu ArrowLeft has nothing to close.
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(menu()).toBeVisible();
});

test('right to left, ArrowLeft opens the submenu on the left and ArrowRight closes it, and start alignment is on the right', async () => {
	await render(DropdownMenuHarness, { dir: 'rtl' });
	await open();
	expect(box(content()).right).toBeCloseTo(box(trigger()).right, 0);
	const moveTo = item('Move to group');
	focus(moveTo);

	await userEvent.keyboard('{ArrowRight}');
	expect(sub().query()).toBeNull();
	await expect.element(moveTo).toHaveFocus();
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(item('storefront')).toHaveFocus();
	expect(box(sub()).right).toBeLessThanOrEqual(box(moveTo).left);

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(sub()).not.toBeInTheDocument();
	await expect.element(moveTo).toHaveFocus();
});

test('the pointer resting on a submenu trigger opens the submenu, another item closes it, and a click opens it at once', async () => {
	await render(DropdownMenuHarness);
	await press(trigger());
	const moveTo = item('Move to group');

	await commands.mouse({ to: at(moveTo) });
	await expect.element(sub()).toBeVisible();
	await expect.element(moveTo).toHaveFocus();

	await commands.mouse({ to: at(item('Archive')) });
	await expect.element(item('Archive')).toHaveFocus();
	await expect.element(sub()).not.toBeInTheDocument();

	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	await moveTo.click();
	await expect.element(sub()).toBeVisible();
	await expect.element(moveTo).toHaveFocus();
});

test('moving toward the open submenu across another item keeps it open; moving away hands focus to the item', async () => {
	await render(DropdownMenuHarness);
	await press(trigger());
	const moveTo = item('Move to group');
	await commands.mouse({ to: at(moveTo, 0.3) });
	await expect.element(sub()).toBeVisible();

	// Down and toward the submenu, onto the end of an item below the trigger.
	await commands.mouse({ to: at(checkbox('Status'), 0.92) });
	await commands.mouse({ to: at(checkbox('Status'), 0.96) });
	await expect.element(moveTo).toHaveFocus();
	await expect.element(sub()).toBeVisible();

	await commands.mouse({ to: at(item('billing-api')) });
	await expect.element(item('billing-api')).toHaveFocus();
	await expect.element(sub()).toBeVisible();

	// Back to the trigger, then away from the submenu.
	await commands.mouse({ to: at(moveTo, 0.3) });
	await expect.element(moveTo).toHaveFocus();
	await commands.mouse({ to: at(checkbox('Status'), 0.92) });
	await commands.mouse({ to: at(checkbox('Status'), 0.1) });
	await expect.element(checkbox('Status')).toHaveFocus();
	await expect.element(sub()).not.toBeInTheDocument();
});

test('a pointer that stops on its way to the submenu hands focus to the item under it', async () => {
	await render(DropdownMenuHarness);
	await press(trigger());
	await commands.mouse({ to: at(item('Move to group'), 0.3) });
	await expect.element(sub()).toBeVisible();

	await commands.mouse({ to: at(checkbox('Status'), 0.92) });
	await expect.element(checkbox('Status')).toHaveFocus();
	await expect.element(sub()).not.toBeInTheDocument();
});

test('choosing an item in the submenu closes both menus and returns focus to the trigger', async () => {
	await render(DropdownMenuHarness);
	await open();
	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('storefront')).toHaveFocus();

	await item('edge-cache').click();
	await expect.element(chosen()).toHaveTextContent('edge-cache');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(sub()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('Tab in the submenu closes both menus and moves on from the trigger', async () => {
	await render(DropdownMenuHarness);
	await open();
	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('storefront')).toHaveFocus();

	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('a tap opens the menu on its click, and a tap on an item chooses it', async () => {
	await render(DropdownMenuHarness);
	const tap = (node: Element) => {
		node.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
		node.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
		node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
	};
	const node = trigger().element();

	node.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
	await expect.element(state()).toHaveTextContent('Closed');
	node.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
	node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
	await expect.element(menu()).toBeVisible();
	await expect.element(menu()).toHaveFocus();

	tap(item('Pin').element());
	await expect.element(chosen()).toHaveTextContent('Pin');
	await expect.element(content()).not.toBeInTheDocument();
});

test('a loading or disabled Button as the trigger opens nothing', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(DropdownMenuHarness, { onOpenChange });

	for (const inactive of ['loading', 'disabled'] as const) {
		await rerender({ inactive });
		(trigger().element() as HTMLElement).click();
		await press(trigger());
		focus(trigger());
		await userEvent.keyboard('{ArrowDown}');
		expect(content().query()).toBeNull();
	}
	expect(onOpenChange).not.toHaveBeenCalled();

	await rerender({ inactive: undefined });
	await press(trigger());
	await expect.element(menu()).toBeVisible();
});

test('open is bindable both ways, and a change from outside reports nothing', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(DropdownMenuHarness, { onOpenChange });

	await rerender({ open: true });
	await expect.element(menu()).toBeVisible();
	await expect.element(menu()).toHaveFocus();
	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onOpenChange).not.toHaveBeenCalled();

	await press(trigger());
	await expect.element(state()).toHaveTextContent('Open');
	await userEvent.keyboard('{Escape}');
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('in a dialog the menu renders inside it, above the backdrop and past its edge, and Escape closes only the menu', async () => {
	await render(DropdownMenuHarness, { scene: 'dialog', into: 'default' });
	const dialog = page.getByTestId('dialog');
	await expect.element(dialog).toBeVisible();
	focus(trigger());

	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
	const node = content().element();
	expect(node.parentElement).toBe(dialog.element());
	const rect = node.getBoundingClientRect();
	expect(rect.bottom).toBeGreaterThan(box(dialog).bottom);
	for (const y of [rect.top + 8, rect.bottom - 8]) {
		expect(node.contains(document.elementFromPoint(rect.left + rect.width / 2, y))).toBe(true);
	}

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect((dialog.element() as HTMLDialogElement).open).toBe(true);
	await expect.element(trigger()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(dialog).not.toBeInTheDocument();
});

test('in a dialog a press on the backdrop closes only the menu, and the next press closes the dialog', async () => {
	await render(DropdownMenuHarness, { scene: 'dialog', into: 'default' });
	const dialog = page.getByTestId('dialog');
	await expect.element(dialog).toBeVisible();
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();

	await press(dialog, 0.5, -0.5);
	await expect.element(content()).not.toBeInTheDocument();
	expect((dialog.element() as HTMLDialogElement).open).toBe(true);
	await expect.element(dialog).toBeVisible();

	await press(dialog, 0.5, -0.5);
	await expect.element(dialog).not.toBeInTheDocument();
});

test('outside a dialog, a press on a button outside closes the menu and presses the button', async () => {
	await render(DropdownMenuHarness);
	await press(trigger());
	await expect.element(menu()).toBeVisible();

	await press(page.getByRole('button', { name: 'Refresh' }));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByTestId('refreshes')).toHaveTextContent('1');
});

test('Delete... opens the alert dialog, and closing it puts focus back on the trigger', async () => {
	await render(DropdownMenuHarness);
	const alert = page.getByRole('alertdialog', { name: 'Delete web-01?' });
	await open();

	await userEvent.keyboard('{End}{Enter}');
	await expect.element(alert).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Keep it' })).toHaveFocus();
	await expect.element(content()).not.toBeInTheDocument();
	await userEvent.keyboard('{Escape}');
	await expect.element(alert).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();

	await press(trigger());
	await item('Delete...').click();
	await expect.element(alert).toBeVisible();
	await page.getByRole('button', { name: 'Keep it' }).click();
	await expect.element(alert).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('as a sidebar row action, the open menu keeps the action shown', async () => {
	await render(DropdownMenuHarness, { scene: 'sidebar' });
	const action = page.getByTestId('action').element();
	const more = page.getByRole('button', { name: 'More for web-01' });
	expect(getComputedStyle(action).opacity).toBe('0');

	focus(more);
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
	await expect.element(menu('More for web-01')).toBeVisible();
	expect(action.contains(document.activeElement)).toBe(false);
	expect(getComputedStyle(action).opacity).toBe('1');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(more).toHaveFocus();
	(more.element() as HTMLElement).blur();
	expect(getComputedStyle(action).opacity).toBe('0');
});

test('at the bottom of the viewport the content flips above the trigger and keeps clear of it', async () => {
	await render(DropdownMenuHarness, { place: 'bottom' });
	await open();

	await expect.element(content()).toHaveAttribute('data-side', 'top');
	const rect = box(content());
	expect(rect.bottom).toBeLessThanOrEqual(box(trigger()).top);
	expect(rect.top).toBeGreaterThanOrEqual(8);
	const [, originY] = getComputedStyle(content().element()).transformOrigin.split(' ');
	expect(parseFloat(originY)).toBeCloseTo(rect.height, 0);
});

test('with more items than fit, the content stays in the viewport and scrolls, and keyboard focus scrolls only the menu', async () => {
	await render(DropdownMenuHarness, { scene: 'long' });
	await tab();
	await userEvent.keyboard('{Enter}');
	await expect.element(item('host-01')).toHaveFocus();
	const node = content().element() as HTMLElement;
	const rect = node.getBoundingClientRect();
	expect(node.scrollHeight).toBeGreaterThan(node.clientHeight);
	expect(rect.top).toBeGreaterThanOrEqual(box(trigger()).bottom);
	expect(rect.bottom).toBeLessThanOrEqual(innerHeight - 8 + 0.5);
	const scrolled = document.scrollingElement?.scrollTop;

	await userEvent.keyboard('{End}');
	await expect.element(item('host-40')).toHaveFocus();
	expect(node.scrollTop).toBeGreaterThan(0);
	expect(box(item('host-40')).bottom).toBeLessThanOrEqual(node.getBoundingClientRect().bottom);
	expect(document.scrollingElement?.scrollTop).toBe(scrolled);
});

/** Waits for the transitions of an element to end, then for two frames of position updates. */
async function rested(element: Element) {
	await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
	for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
}

test('a held press opens the menu against the resting trigger, and the release does not move it', async () => {
	await render(DropdownMenuHarness, { duration: 0 });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const button = trigger().element();
	const rest = button.getBoundingClientRect().left;

	await commands.mouse({ to: at(trigger()), button: 'down' });
	await expect.element(menu()).toBeVisible();
	await rested(button);
	expect(scale(button)).toBeLessThan(1);
	const held = box(content()).left;
	expect(Math.abs(held - rest)).toBeLessThanOrEqual(0.1);

	await commands.mouse({ button: 'up' });
	await rested(button);
	expect(scale(button)).toBe(1);
	expect(Math.abs(box(content()).left - held)).toBeLessThanOrEqual(0.1);
});

test('with one menu open, a held press on another trigger opens its menu where the release leaves it', async () => {
	await render(DropdownMenuHarness, { duration: 0, second: true });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const filters = page.getByRole('button', { name: 'Filters' });
	const other = page.getByTestId('content-b');
	await press(trigger());
	await expect.element(menu()).toBeVisible();
	const rest = filters.element().getBoundingClientRect().left;

	await commands.mouse({ to: at(filters), button: 'down' });
	await expect.element(other).toBeVisible();
	await expect.element(content()).not.toBeInTheDocument();
	await rested(filters.element());
	expect(scale(filters.element())).toBeLessThan(1);
	const held = box(other).left;
	expect(Math.abs(held - rest)).toBeLessThanOrEqual(0.1);

	await commands.mouse({ button: 'up' });
	await rested(filters.element());
	expect(Math.abs(box(other).left - held)).toBeLessThanOrEqual(0.1);
});

test('through the entrance the aligned edge and the trigger-side edge hold still, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		for (const align of ['start', 'center', 'end'] as const) {
			const { unmount } = await render(DropdownMenuHarness, {
				dir,
				align,
				duration: 10000,
				easing: 'linear'
			});
			await tab();
			await userEvent.keyboard('{Enter}');
			const node = content().element();
			const list = await running(node);
			// The alignment after flipping: near the viewport edge, end can turn into start.
			const placed = node.getAttribute('data-align');
			const edges = () => {
				const rect = node.getBoundingClientRect();
				const left = (placed === 'start') === (dir === 'ltr');
				const aligned =
					placed === 'center' ? (rect.left + rect.right) / 2 : left ? rect.left : rect.right;
				return { aligned, top: rect.top };
			};

			seek(list, 1);
			const rest = edges();
			for (const fraction of [0, 0.25, 0.5, 0.75]) {
				seek(list, fraction);
				const now = edges();
				const at = `${dir} ${align}, placed ${placed}, at ${fraction}`;
				expect(Math.abs(now.aligned - rest.aligned), at).toBeLessThanOrEqual(0.1);
				expect(Math.abs(now.top - rest.top), at).toBeLessThanOrEqual(0.1);
			}
			seek(list, 0);
			expect(opacity(node)).toBe(0);
			expect(scale(node)).toBeCloseTo(0.96, 3);
			finish(list);
			await unmount();
		}
	}
});

test('through its entrance a submenu holds still its edge toward the trigger and its top, in both directions', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(DropdownMenuHarness, {
			dir,
			duration: 10000,
			easing: 'linear'
		});
		await tab();
		await userEvent.keyboard('{Enter}');
		finish(await running(content().element()));
		focus(item('Move to group'));
		await userEvent.keyboard(dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');
		const node = sub().element();
		const list = await running(node);
		const edges = () => {
			const rect = node.getBoundingClientRect();
			return { near: dir === 'ltr' ? rect.left : rect.right, top: rect.top };
		};

		seek(list, 1);
		const rest = edges();
		for (const fraction of [0, 0.25, 0.5, 0.75]) {
			seek(list, fraction);
			const now = edges();
			const at = `${dir} at ${fraction}`;
			expect(Math.abs(now.near - rest.near), at).toBeLessThanOrEqual(0.1);
			expect(Math.abs(now.top - rest.top), at).toBeLessThanOrEqual(0.1);
		}
		finish(list);
		await unmount();
	}
});

test('an open trigger takes the fill of its pressed button, without the scale', async () => {
	const probe = document.createElement('div');
	onTestFinished(() => probe.remove());
	const style = (element: Element) => {
		const { backgroundColor, backgroundImage, boxShadow } = getComputedStyle(element);
		return { backgroundColor, backgroundImage, boxShadow };
	};

	// A ghost button: the pressed fill is the selected state.
	const sidebar = await render(DropdownMenuHarness, { scene: 'sidebar' });
	page.getByTestId('stage').element().append(probe);
	probe.style.backgroundColor = 'var(--palta-color-state-selected)';
	const more = page.getByRole('button', { name: 'More for web-01' });
	const closed = getComputedStyle(more.element()).backgroundColor;
	focus(more);
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
	const expanded = getComputedStyle(more.element()).backgroundColor;
	expect(expanded).not.toBe(closed);
	expect(expanded).toBe(getComputedStyle(probe).backgroundColor);
	expect(scale(more.element())).toBe(1);
	await sidebar.unmount();

	// A soft button: the hover fill, with the pressed shadow and no sheen.
	await render(DropdownMenuHarness);
	page.getByTestId('stage').element().append(probe);
	probe.style.backgroundColor = 'var(--palta-color-control-fill-hover)';
	probe.style.boxShadow = 'var(--palta-shadow-pressed)';
	const before = style(trigger().element());
	await open();
	const pressed = style(trigger().element());
	expect(pressed).not.toEqual(before);
	expect(pressed).toEqual({ ...style(probe), backgroundImage: 'none' });
	expect(scale(trigger().element())).toBe(1);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(style(trigger().element())).toEqual(before);
});

test('closing while it opens, and opening while it closes, turn around from where the menu got to', async () => {
	await render(DropdownMenuHarness, { duration: 10000, easing: 'linear' });
	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	const opening = await running(node);
	seek(opening, 0.5);
	const half = opacity(node);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await running(node);
	expect(opacity(node)).toBeCloseTo(half, 1);
	seek(closing, 0.5);
	const quarter = opacity(node);
	expect(quarter).toBeLessThan(half);

	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	const reopening = await running(node);
	expect(opacity(node)).toBeCloseTo(quarter, 1);
	expect(content().element()).toBe(node);
	finish(reopening);
	await expect.poll(() => transitions(node)).toEqual([]);
	await expect.element(item('Pin')).toHaveFocus();
});

test('duration and easing set the transitions of the menu and the submenu, opening and closing', async () => {
	await render(DropdownMenuHarness, { duration: 5000, easing: 'linear' });
	const timing = (list: Animation[]) =>
		list.map((transition) => {
			const { duration, easing } = transition.effect?.getComputedTiming() ?? {};
			return { duration, easing };
		});
	const expected = Array(2).fill({ duration: 5000, easing: 'linear' });

	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	const opening = await running(node);
	expect(timing(opening)).toEqual(expected);
	finish(opening);
	await expect.poll(() => transitions(node)).toEqual([]);

	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	const submenu = await running(sub().element());
	expect(timing(submenu)).toEqual(expected);
	finish(submenu);

	await userEvent.keyboard('{Escape}{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await running(node);
	expect(timing(closing)).toEqual(expected);
	finish(closing);
	await expect.element(content()).not.toBeInTheDocument();
});

test('by default it opens over the menu duration with the enter easing, and closes faster with the standard easing', async () => {
	await render(DropdownMenuHarness, { into: 'default' });
	const probe = document.createElement('span');
	document.body.append(probe);
	onTestFinished(() => probe.remove());
	const token = (duration: string, easing: string) => {
		probe.style.transitionDuration = `var(${duration})`;
		probe.style.transitionTimingFunction = `var(${easing})`;
		const style = getComputedStyle(probe);
		return [style.transitionDuration, style.transitionTimingFunction];
	};
	const timing = (node: Element) => {
		const style = getComputedStyle(node);
		return [style.transitionDuration, style.transitionTimingFunction];
	};
	const opening = token('--palta-duration-menu', '--palta-ease-enter');
	const closing = token('--palta-duration-fast', '--palta-ease-standard');
	expect(parseFloat(closing[0])).toBeLessThan(parseFloat(opening[0]));

	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	finish(await running(node));
	expect(timing(node)).toEqual(opening);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const list = await running(node);
	expect(timing(node)).toEqual(closing);
	finish(list);
	await expect.element(content()).not.toBeInTheDocument();
});

test('reduced motion opens and closes at once, even with a duration set', async () => {
	await render(DropdownMenuHarness, { duration: 5000, reducedMotion: true });
	await open();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(DropdownMenuHarness, { duration: 5000 });
	await open();
	expect(transitions(content().element())).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
});

test('a closing menu takes no presses and no focus', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { duration: 10000, onOpenChange });
	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element() as HTMLElement;
	finish(await running(node));
	await expect.poll(() => transitions(node)).toEqual([]);
	const pin = node.querySelector<HTMLElement>('[role="menuitem"]');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await running(node);
	expect(node.inert).toBe(true);
	await press(content(), 0.5, 0.04);
	pin?.focus();
	expect(document.activeElement).not.toBe(pin);
	expect(text(chosen())).toBe('');
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('a part outside DropdownMenu.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(DropdownMenuItem)).rejects.toThrow(
		'DropdownMenu.Item must be inside DropdownMenu.Root'
	);
});

test('unmounting an open menu removes its content and every listener it added', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
	const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
	const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
	const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
	const { unmount } = await render(DropdownMenuHarness);
	const before = add.mock.calls.length;

	await open();
	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('storefront')).toHaveFocus();
	const added = add.mock.calls.slice(before).map(([type, listener], index) => ({
		target: add.mock.contexts[before + index],
		type,
		listener
	}));
	expect(added.length).toBeGreaterThan(0);
	expect(observe).toHaveBeenCalled();

	await unmount();
	expect(document.querySelector('[role="menu"]')).toBeNull();
	const removed = remove.mock.calls.map(([type, listener], index) => ({
		target: remove.mock.contexts[index],
		type,
		listener
	}));
	const leaked = added.filter(
		(entry) =>
			!removed.some(
				(other) =>
					other.target === entry.target &&
					other.type === entry.type &&
					other.listener === entry.listener
			)
	);
	expect(leaked.map(({ type }) => type)).toEqual([]);
	expect(new Set(disconnect.mock.contexts)).toEqual(new Set(observe.mock.contexts));
});

test('an open menu and submenu have no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(DropdownMenuHarness, { theme });
		await open();
		focus(item('Move to group'));
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(item('storefront')).toHaveFocus();

		expect((await axe.run(container)).violations).toEqual([]);
		for (const node of [content().element(), sub().element()]) {
			const contrast = await axe.run(node, { runOnly: ['color-contrast'] });
			expect(contrast.violations).toEqual([]);
			expect(contrast.incomplete).toEqual([]);
		}
		await unmount();
	}
});
