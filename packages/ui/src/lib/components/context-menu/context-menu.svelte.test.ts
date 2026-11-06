import { flushSync } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	frames,
	middle,
	openContextMenu,
	parkMouse,
	pointer,
	rightButton,
	rightClick,
	start,
	targetEdge
} from '../shared.test.utils.js';
import { computed, resolve } from '../style.test.utils.js';
import type { Point } from '../../overlay/floating.svelte.js';
import ContextMenuHarness from './ContextMenuHarness.test.svelte';
import ContextMenuListRowHarness from './ContextMenuListRowHarness.test.svelte';
import * as ContextMenu from './index.js';

const area = () => page.getByTestId('area');
const cell = () => page.getByTestId('cell');
const rowButton = () => page.getByTestId('row-button');
const content = () => page.getByTestId('content');
const menu = (name = 'Actions for web-01') => page.getByRole('menu', { name });
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
const clicks = () => page.getByTestId('clicks');

const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

/** A `contextmenu` from the keyboard, as Chromium sends it for Shift+F10. */
const fromKeyboard: PointerEventInit = { pointerType: 'mouse', button: -1, buttons: 0 };
const finger: PointerEventInit = { pointerType: 'touch', pointerId: 2, button: 0, buttons: 1 };

/** Fails unless the menu has its top left corner 2px right of and below `at`. */
async function expectAt(at: Point) {
	await expect
		.poll(() => {
			const r = content().element().getBoundingClientRect();
			return [Math.round(r.left - at.x), Math.round(r.top - at.y)];
		})
		.toEqual([2, 2]);
}

/** The computed `user-select`, or `-webkit-user-select` where only that one exists. */
function userSelect(el: Element) {
	const style = getComputedStyle(el);
	return style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select');
}

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

test('a menu part outside a root names both roots it can be inside', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(ContextMenu.Item)).rejects.toThrow(
		'must be inside DropdownMenu.Root or ContextMenu.Root'
	);
});

test('a touch held 700ms opens the menu at the press point, and held 699ms it does not', async () => {
	const onOpenChange = vi.fn();
	await render(ContextMenuHarness, { onOpenChange });
	fakeTimers();
	const target = cell().element();
	const at = middle(target);

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(699);
	flushSync();
	expect(onOpenChange).not.toHaveBeenCalled();

	vi.advanceTimersByTime(1);
	await expect.poll(() => onOpenChange.mock.calls).toEqual([[true]]);
	await expect.element(menu()).toBeVisible();
	await expectAt(at);
});

test('a touch that moves 9px opens nothing, and one that moves 8px still opens the menu', async () => {
	const onOpenChange = vi.fn();
	await render(ContextMenuHarness, { onOpenChange });
	fakeTimers();
	const target = cell().element();
	const at = middle(target);

	pointer(target, 'pointerdown', at, finger);
	pointer(target, 'pointermove', { x: at.x + 9, y: at.y }, finger);
	vi.advanceTimersByTime(700);
	flushSync();
	expect(onOpenChange).not.toHaveBeenCalled();
	pointer(target, 'pointerup', { x: at.x + 9, y: at.y }, { ...finger, buttons: 0 });

	pointer(target, 'pointerdown', at, finger);
	pointer(target, 'pointermove', { x: at.x, y: at.y + 8 }, finger);
	vi.advanceTimersByTime(700);
	await expect.poll(() => onOpenChange.mock.calls).toEqual([[true]]);
	await expect.element(menu()).toBeVisible();
});

test('a touch that ends, is cancelled, meets a disabled area, or whose area unmounts leaves the menu closed at 700ms', async () => {
	const onOpenChange = vi.fn();
	const view = await render(ContextMenuHarness, { onOpenChange });
	fakeTimers();
	const target = cell().element();
	const at = middle(target);
	const lifted = { ...finger, buttons: 0 };

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(300);
	pointer(target, 'pointerup', at, lifted);
	vi.advanceTimersByTime(700);
	flushSync();
	expect(onOpenChange, 'after pointerup').not.toHaveBeenCalled();

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(300);
	pointer(target, 'pointercancel', at, lifted);
	vi.advanceTimersByTime(700);
	flushSync();
	expect(onOpenChange, 'after pointercancel').not.toHaveBeenCalled();

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(300);
	await view.rerender({ disabled: true });
	vi.advanceTimersByTime(700);
	flushSync();
	expect(onOpenChange, 'after disabled').not.toHaveBeenCalled();
	await view.rerender({ disabled: false });

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(300);
	await view.unmount();
	vi.advanceTimersByTime(700);
	flushSync();
	expect(onOpenChange, 'after unmount').not.toHaveBeenCalled();
});

test('a contextmenu during a touch opens the menu at its point, and the 700ms mark does not move it', async () => {
	const onOpenChange = vi.fn();
	await render(ContextMenuHarness, { onOpenChange });
	fakeTimers();
	const target = cell().element();
	const at = middle(target);
	const there = { x: at.x + 6, y: at.y + 6 };

	pointer(target, 'pointerdown', at, finger);
	vi.advanceTimersByTime(500);
	expect(pointer(target, 'contextmenu', there, { pointerType: 'touch' })).toBe(false);
	await expect.poll(() => onOpenChange.mock.calls).toEqual([[true]]);
	await expectAt(there);

	vi.advanceTimersByTime(200);
	flushSync();
	await frames(2);
	const r = content().element().getBoundingClientRect();
	expect([Math.round(r.left - there.x), Math.round(r.top - there.y)]).toEqual([2, 2]);
	expect(onOpenChange.mock.calls).toEqual([[true]]);
});

test('while a touch is held the area has data-touch-press and selects no text, and after pointerup it has neither', async () => {
	await render(ContextMenuHarness);
	fakeTimers();
	const node = area().element();
	const target = cell().element();
	const at = middle(target);
	expect(userSelect(node)).not.toBe('none');

	pointer(target, 'pointerdown', at, finger);
	await expect.element(area()).toHaveAttribute('data-touch-press');
	expect(userSelect(node)).toBe('none');

	pointer(target, 'pointerup', at, { ...finger, buttons: 0 });
	await expect.element(area()).not.toHaveAttribute('data-touch-press');
	expect(userSelect(node)).not.toBe('none');
});

test('after a long-press open, the click that follows on a button in the area is prevented and its handler does not run', async () => {
	await render(ContextMenuHarness);
	fakeTimers();
	const button = rowButton().element();
	const at = middle(button);

	pointer(button, 'pointerdown', at, finger);
	vi.advanceTimersByTime(700);
	await expect.element(menu()).toBeVisible();
	pointer(button, 'pointerup', at, { ...finger, buttons: 0 });

	const click = new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		detail: 1,
		clientX: at.x,
		clientY: at.y
	});
	expect(button.dispatchEvent(click)).toBe(false);
	flushSync();
	expect(clicks().element().textContent).toBe('0');
	await expect.element(menu()).toBeVisible();
});

test('after a long-press open that no click follows, the close disarms the click stopper and the next tap runs the button', async () => {
	await render(ContextMenuHarness);
	fakeTimers();
	const button = rowButton().element();
	const at = middle(button);
	const lifted = { ...finger, buttons: 0 };

	pointer(button, 'pointerdown', at, finger);
	vi.advanceTimersByTime(700);
	await expect.element(menu()).toBeVisible();
	pointer(button, 'pointerup', at, lifted);

	const field = start().element();
	pointer(field, 'pointerdown', middle(field), finger);
	await expect.element(content()).not.toBeInTheDocument();
	pointer(field, 'pointerup', middle(field), lifted);

	pointer(button, 'pointerdown', at, finger);
	pointer(button, 'pointerup', at, lifted);
	const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
	expect(button.dispatchEvent(click)).toBe(true);
	await expect.element(clicks()).toHaveTextContent('1');
});

test('a contextmenu after a right press, or after a Control press, opens at the point with focus on the menu', async () => {
	await render(ContextMenuHarness);
	const target = cell().element();
	const at = middle(target);

	pointer(target, 'pointerdown', at, rightButton);
	expect(pointer(target, 'contextmenu', at, rightButton)).toBe(false);
	await expect.element(menu()).toHaveFocus();
	await expectAt(at);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	const there = { x: at.x + 4, y: at.y + 3 };
	pointer(target, 'pointerdown', there, {
		pointerType: 'mouse',
		button: 0,
		buttons: 1,
		ctrlKey: true
	});
	expect(pointer(target, 'contextmenu', there, { pointerType: 'mouse', ctrlKey: true })).toBe(
		false
	);
	await expect.element(menu()).toHaveFocus();
	await expectAt(there);
});

test('a contextmenu with no context press before it opens with the first item focused, also when a key went down in the area after a press', async () => {
	await render(ContextMenuHarness);
	const button = rowButton().element() as HTMLElement;

	button.focus();
	expect(pointer(button, 'contextmenu', middle(button), fromKeyboard)).toBe(false);
	await expect.element(item('Pin')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	const target = cell().element();
	pointer(target, 'pointerdown', middle(target), rightButton);
	button.focus();
	button.dispatchEvent(
		new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true })
	);
	expect(pointer(button, 'contextmenu', middle(button), fromKeyboard)).toBe(false);
	await expect.element(item('Pin')).toHaveFocus();
});

test('once the inner of nested areas took a right-click, a keyboard contextmenu on the outer area opens the outer menu from the keyboard', async () => {
	await render(ContextMenuHarness, { scene: 'nested' });
	const target = cell().element();
	const at = middle(target);

	expect(rightClick(target, at)).toBe(false);
	await expect.element(menu()).toHaveFocus();
	expect(page.getByTestId('outer-content').query()).toBeNull();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();

	const outer = page.getByTestId('outer-button').element() as HTMLElement;
	outer.focus();
	expect(pointer(outer, 'contextmenu', middle(outer), fromKeyboard)).toBe(false);
	await expect.element(item('Copy transcript')).toHaveFocus();
});

test('a keyboard contextmenu on a wide target opens a menu narrower than the target', async () => {
	await render(ContextMenuHarness);
	const wide = page.getByTestId('wide').element() as HTMLElement;

	wide.focus();
	pointer(wide, 'contextmenu', middle(wide), fromKeyboard);
	await expect.element(item('Pin')).toHaveFocus();
	await expect.poll(() => (content().element() as HTMLElement).style.top).not.toBe('');
	await frames(2);
	expect(content().element().getBoundingClientRect().width).toBeLessThan(
		wide.getBoundingClientRect().width
	);
});

test('a contextmenu on the open menu is prevented and leaves the menu where it is', async () => {
	await render(ContextMenuHarness);
	const target = cell().element();
	const at = middle(target);
	rightClick(target, at);
	await expectAt(at);

	const node = item('Rename').element();
	const p = middle(node);
	pointer(node, 'pointerdown', p, rightButton);
	expect(pointer(node, 'contextmenu', p, rightButton)).toBe(false);
	await frames(2);
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	const r = content().element().getBoundingClientRect();
	expect([Math.round(r.left - at.x), Math.round(r.top - at.y)]).toEqual([2, 2]);
});

test('a right press on the area of the open menu leaves it open, and one on another area closes it', async () => {
	const onOpenChange = vi.fn();
	await render(ContextMenuHarness, { onOpenChange, scene: 'areas' });
	const target = cell().element();
	const at = middle(target);
	rightClick(target, at);
	await expect.element(menu()).toBeVisible();

	pointer(target, 'pointerdown', { x: at.x + 5, y: at.y }, rightButton);
	await frames(2);
	expect(onOpenChange.mock.calls).toEqual([[true]]);
	await expect.element(content()).toHaveAttribute('data-state', 'open');

	const other = page.getByTestId('cell-b').element();
	pointer(other, 'pointerdown', middle(other), rightButton);
	await expect.poll(() => onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('a tap on the area of the open menu closes it', async () => {
	const onOpenChange = vi.fn();
	await render(ContextMenuHarness, { onOpenChange });
	const target = cell().element();
	const at = middle(target);
	rightClick(target, at);
	await expect.element(menu()).toBeVisible();

	pointer(target, 'pointerdown', at, finger);
	pointer(target, 'pointerup', at, { ...finger, buttons: 0 });
	await expect.poll(() => onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('the menu takes its name from the aria-labelledby it is given', async () => {
	await render(ContextMenuHarness, { labelledby: true });
	rightClick(cell().element(), middle(cell().element()));

	await expect.element(menu('Host web-01')).toBeVisible();
});

test('a long press on a DropdownMenu trigger in the area closes its open menu as the context menu opens', async () => {
	await render(ContextMenuHarness, { dropdown: true });
	fakeTimers();
	const more = page.getByTestId('more').element();
	const at = middle(more);
	const lifted = { ...finger, buttons: 0 };

	pointer(more, 'pointerdown', at, finger);
	pointer(more, 'pointerup', at, lifted);
	more.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
	await expect.element(menu('More for web-01')).toBeVisible();

	pointer(more, 'pointerdown', at, finger);
	vi.advanceTimersByTime(700);
	await expect.element(menu()).toBeVisible();
	await expect.element(page.getByTestId('dropdown')).not.toBeInTheDocument();
});

test('a right-click on the trigger of an open DropdownMenu, from one of its items, returns focus to that trigger on Escape', async () => {
	await render(ContextMenuHarness, { dropdown: true });
	const more = page.getByTestId('more');
	const node = more.element() as HTMLElement;

	node.focus();
	await userEvent.keyboard('{Enter}');
	const dropdown = menu('More for web-01');
	await expect.element(dropdown.getByRole('menuitem', { name: 'Pin' })).toHaveFocus();

	expect(rightClick(node, middle(node))).toBe(false);
	await expect.element(menu()).toHaveFocus();
	await expect.element(page.getByTestId('dropdown')).not.toBeInTheDocument();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(more).toHaveFocus();
});

test('a contextmenu on a checkbox in the area opens the menu, and one on a text field keeps the browser menu', async () => {
	await render(ContextMenuHarness, { inputs: true });
	const note = page.getByTestId('note').element();
	const check = page.getByTestId('check').element();

	expect(rightClick(note, middle(note)), 'text field').toBe(true);
	expect(content().query()).toBeNull();
	expect(rightClick(check, middle(check)), 'checkbox').toBe(false);
	await expect.element(menu()).toBeVisible();
});

test('a menu opened with nothing focused returns focus nowhere, and a long press right after a tap closed the menu keeps the earlier return element', async () => {
	await render(ContextMenuHarness);
	fakeTimers();
	const button = rowButton().element() as HTMLElement;
	const target = cell().element();
	const at = middle(target);

	button.focus();
	rightClick(target, at);
	await expect.element(menu()).toHaveFocus();

	// The press of the long press closes the menu as a tap, and the hold opens it again.
	pointer(target, 'pointerdown', at, finger);
	await expect.element(content()).not.toBeInTheDocument();
	vi.advanceTimersByTime(700);
	await expect.element(menu()).toHaveFocus();
	pointer(target, 'pointerup', at, { ...finger, buttons: 0 });
	await userEvent.keyboard('{Escape}');
	await expect.element(rowButton()).toHaveFocus();

	button.blur();
	expect(document.activeElement).toBe(document.body);
	rightClick(target, at);
	await expect.element(menu()).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(document.body);
});

/** A two-finger `touchmove` on the element, as a pinch sends it. Returns false when prevented. */
function pinch(target: Element) {
	const at = middle(target);
	let event: Event;
	try {
		const touch = (identifier: number, dx: number) =>
			new Touch({ identifier, target, clientX: at.x + dx, clientY: at.y });
		event = new TouchEvent('touchmove', {
			bubbles: true,
			cancelable: true,
			touches: [touch(1, -20), touch(2, 20)]
		});
	} catch {
		// Where touch events cannot be constructed, an event of the same type and shape.
		event = new Event('touchmove', { bubbles: true, cancelable: true });
		Object.defineProperty(event, 'touches', { value: [{}, {}] });
	}
	return target.dispatchEvent(event);
}

test('while the menu is open, a plain wheel outside it is prevented, and a Control wheel and a pinch outside it are not', async () => {
	await render(ContextMenuHarness);
	rightClick(cell().element(), middle(cell().element()));
	await expect.element(menu()).toBeVisible();
	const field = start().element();
	const wheel = (init: WheelEventInit = {}) =>
		field.dispatchEvent(
			new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100, ...init })
		);

	expect(wheel(), 'plain wheel').toBe(false);
	expect(wheel({ ctrlKey: true }), 'Control wheel').toBe(true);
	expect(pinch(field), 'pinch').toBe(true);
});

test('the area of an open menu takes the hover fill, a 1px inset edge and a 6px radius until it closes, and keeps a radius of its own', async () => {
	const view = await render(ContextMenuHarness);
	const node = area().element();
	const target = cell().element();
	const look = () => {
		const style = getComputedStyle(node);
		return [style.backgroundColor, style.boxShadow, style.borderTopLeftRadius];
	};
	const closed = ['rgba(0, 0, 0, 0)', 'none', '0px'];
	expect(look()).toEqual(closed);

	await openContextMenu(target, 'Actions for web-01');
	expect(look()).toEqual([
		resolve('var(--palta-color-state-hover)', node),
		computed('box-shadow', `inset 0 0 0 1px ${targetEdge(node)}`, node),
		'6px'
	]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(look()).toEqual(closed);

	await view.rerender({ ownRadius: true });
	await openContextMenu(target, 'Actions for web-01');
	expect(getComputedStyle(node).borderTopLeftRadius).toBe('10px');
});

test('a selected ListRow is an area through child, and while open keeps its lit top beside the 1px edge', async () => {
	await render(ContextMenuListRowHarness);
	const node = page.getByTestId('host');
	const element = node.element();
	const inner = element.querySelector('a')!;
	const at = middle(inner);

	expect(rightClick(inner, at)).toBe(false);
	await expect.element(menu()).toHaveFocus();
	await expect.element(node).toHaveAttribute('data-context-menu-area', '');
	await expect.element(node).toHaveAttribute('data-state', 'open');

	pointer(inner, 'pointerdown', at, rightButton);
	await frames(2);
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	expect(getComputedStyle(element).boxShadow).toBe(
		computed(
			'box-shadow',
			`inset 0 1px 0 var(--palta-color-edge-light), inset 0 0 0 1px ${targetEdge(element)}`,
			element
		)
	);
});
