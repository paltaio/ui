import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import type { ComponentProps } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { at, focus, parkMouse, press, start, tab } from '../shared.test.utils.js';
import { transitions } from '../style.test.utils.js';
import DropdownMenuEditorHarness from './DropdownMenuEditorHarness.test.svelte';
import DropdownMenuHarness from './DropdownMenuHarness.test.svelte';
import DropdownMenuHotkeyHarness from './DropdownMenuHotkeyHarness.test.svelte';
import DropdownMenuItem from './DropdownMenuItem.svelte';
import DropdownMenuLinkHarness, { anchorOnly } from './DropdownMenuLinkHarness.test.svelte';
import {
	box,
	checkbox,
	chosen,
	content,
	item,
	menu,
	scale,
	sub,
	text,
	trigger
} from './dropdown-menu.test.utils.js';

const radio = (name: string) => page.getByRole('menuitemradio', { name });
const state = () => page.getByTestId('state');

/** Opens the menu from the keyboard, with its first item focused. */
async function open() {
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();
}

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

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
	await tab(trigger());

	await userEvent.keyboard(' ');
	await expect.element(item('Pin')).toHaveFocus();
});

test('ArrowDown on the trigger opens the menu at its first item, ArrowUp at its last', async () => {
	await render(DropdownMenuHarness);
	await tab(trigger());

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

test('once a press on the trigger or in the menu ends, a Control press on the trigger released on an item chooses nothing', async () => {
	await render(DropdownMenuHarness);
	onTestFinished(() => commands.mouse({ button: 'up' }));
	onTestFinished(() => userEvent.keyboard('{/Control}'));
	// The trigger ignores a Control press, so only an earlier press could make its release choose.
	const controlDrag = async () => {
		await userEvent.keyboard('{Control>}');
		await commands.mouse({ to: at(trigger()), button: 'down' });
		await commands.mouse({ to: at(item('Archive')), button: 'up' });
		await userEvent.keyboard('{/Control}');
		await expect.element(menu()).toBeVisible();
		expect(text(chosen())).toBe('');
	};
	await press(trigger());
	await expect.element(menu()).toBeVisible();
	await controlDrag();

	await press(item('Restart'));
	await controlDrag();
});

test('a press outside closes the menu and focus goes where it lands; a press that starts inside does not close it', async () => {
	const onOpenChange = vi.fn();
	await render(DropdownMenuHarness, { onOpenChange });
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await press(trigger());
	await expect.element(menu()).toBeVisible();

	await commands.mouse({ to: at(page.getByText('Columns')), button: 'down' });
	await commands.mouse({ to: at(start()), button: 'up' });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	expect(onOpenChange.mock.calls).toEqual([[true]]);

	await press(start());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(start()).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	expect(text(chosen())).toBe('');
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

test('a link item puts the attributes of a link on its anchor, and a disabled one renders a div without them', async () => {
	// @ts-expect-error anchor attributes need href
	void ({ download: 'build.log' } satisfies ComponentProps<typeof DropdownMenuItem>);
	// @ts-expect-error anchor attributes need href
	void ({ target: '_blank' } satisfies ComponentProps<typeof DropdownMenuItem>);
	await render(DropdownMenuLinkHarness);

	const link = item('Download log').element();
	expect(link.tagName).toBe('A');
	expect.soft(link.getAttribute('href'), 'href').toBe('/files/build.log');
	const disabled = item('Download archive').element();
	expect(disabled.tagName).toBe('DIV');
	expect.soft(disabled.getAttribute('href'), 'disabled href').toBeNull();
	for (const [name, value] of Object.entries(anchorOnly)) {
		expect.soft(link.getAttribute(name), name).toBe(value);
		expect.soft(disabled.getAttribute(name), `disabled ${name}`).toBeNull();
	}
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
	await tab(trigger());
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

test('an open menu and submenu have no axe violations, contrast included, in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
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

const editor = () => page.getByRole('textbox', { name: 'Editor' });

test('show opens the menu from outside with focus where it asks', async () => {
	const { component } = await render(DropdownMenuEditorHarness);
	focus(editor());

	component.show('last');
	await expect.element(item('Archive')).toHaveFocus();
});

test('with finalFocus, Escape closes the menu and focuses the element it returns', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(editor()).toHaveFocus();
});

test('with finalFocus, choosing an item closes the menu and focuses the element it returns', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	await press(trigger());
	await expect.element(menu()).toHaveFocus();

	await item('Rename').click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(editor()).toHaveFocus();
});

test('with finalFocus, closing through open focuses the element it returns', async () => {
	const { rerender } = await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	await rerender({ open: true });
	await expect.element(menu()).toHaveFocus();

	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(editor()).toHaveFocus();
});

test('when finalFocus returns null, Escape focuses the trigger', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'null' });
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('with finalFocus, Escape in a submenu still focuses its trigger', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	focus(item('Move to group'));
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('storefront')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(sub()).not.toBeInTheDocument();
	await expect.element(item('Move to group')).toHaveFocus();
});

test('with finalFocus, Tab closes the menu and moves on from the trigger', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	focus(trigger());
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Pin')).toHaveFocus();

	await userEvent.tab();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('with finalFocus, a press on the trigger of the open menu closes it and focuses the element it returns', async () => {
	await render(DropdownMenuEditorHarness, { finalFocus: 'editor' });
	await press(trigger());
	await expect.element(menu()).toHaveFocus();

	await press(trigger());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(editor()).toHaveFocus();
});

test('an item with a hotkey definition shows its keys and carries aria-keyshortcuts', async () => {
	await render(DropdownMenuHotkeyHarness);
	const rename = item('Rename');
	await expect.element(rename).toHaveAttribute('aria-keyshortcuts', 'Control+E');

	const keys = rename.element().querySelector('[data-slot="dropdown-menu-shortcut"]');
	const caps = [...(keys?.querySelectorAll('[data-slot="kbd-key"]') ?? [])];
	expect(caps.map((cap) => cap.textContent?.trim())).toEqual(['Ctrl', 'E']);
});
