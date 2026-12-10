import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { wait } from '../shared.test.utils.js';
import DialogHarness from './DialogHarness.test.svelte';
import {
	backdrop,
	box,
	close,
	content,
	dialog,
	drag,
	handleSelector,
	pointer,
	state,
	toward,
	trigger,
	viewportMouse
} from './dialog.test.utils.js';
import type { DialogSide } from './types.js';

test('a swipe past a quarter of the sheet toward its edge closes it, on every side and in both directions', async () => {
	const cases: [DialogSide, 'ltr' | 'rtl'][] = [
		['top', 'ltr'],
		['right', 'ltr'],
		['bottom', 'ltr'],
		['left', 'ltr'],
		['start', 'rtl'],
		['end', 'rtl']
	];
	for (const [side, dir] of cases) {
		const onOpenChange = vi.fn();
		const { unmount } = await render(DialogHarness, {
			side,
			dir,
			open: true,
			onOpenChange,
			interactOutsideBehavior: 'ignore',
			escapeKeydownBehavior: 'ignore'
		});
		await expect.element(content()).toBeVisible();
		const rest = box();
		const vertical = side === 'top' || side === 'bottom';
		const size = vertical ? rest.height : rest.width;
		const distance = Math.round(size * 0.4);

		const finger = await drag(side, distance, dialog(), dir === 'rtl');
		const moved = vertical ? box().top - rest.top : box().left - rest.left;
		const [sx, sy] = toward[side];
		const flip = dir === 'rtl' && (side === 'start' || side === 'end') ? -1 : 1;
		expect(moved).toBeCloseTo((vertical ? sy : sx * flip) * distance, 0);
		expect(backdrop()).toBeCloseTo(1 - distance / size, 1);
		await wait(120);
		finger.up();

		await expect.element(content()).not.toBeInTheDocument();
		await expect.element(state()).toHaveTextContent('Closed');
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
		await unmount();
	}
});

test('a drag away from the edge moves the sheet a few pixels at most', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = pointer(dialog());
	finger.down();
	await finger.move(0, -10);
	await finger.move(0, -60);
	const small = rest.top - box().top;
	await finger.move(0, -300);
	const far = rest.top - box().top;
	expect(small).toBeGreaterThan(0);
	expect(far).toBeGreaterThan(small);
	expect(far).toBeLessThanOrEqual(6);
	expect(backdrop()).toBe(1);

	finger.up();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag that starts on a field, or across the axis, does not move the sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const field = page.getByRole('textbox', { name: 'Name' }).element();
	let finger = pointer(field);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 120);
	expect(box()).toEqual(rest);
	finger.up();

	finger = pointer(dialog());
	finger.down();
	await finger.move(12, 4);
	await finger.move(12, 120);
	expect(box()).toEqual(rest);
	finger.up();
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag from a button moves the sheet and puts it back on a short release without clicking it', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const closeButton = close().element() as HTMLElement;

	const finger = pointer(closeButton);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 50);
	expect(box().top - rest.top).toBeCloseTo(40, 0);
	await wait(120);
	finger.up();
	closeButton.click();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag from inside a shown popover in the sheet does not move the sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const layer = document.createElement('div');
	layer.popover = 'manual';
	layer.textContent = 'Saved';
	dialog().append(layer);
	layer.showPopover();

	const finger = pointer(layer);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 120);
	expect(box()).toEqual(rest);
	finger.up();
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag inside a list that can scroll that way does not move the sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true, list: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const list = page.getByTestId('list').element();
	const item = list.querySelector('li')!;
	list.scrollTop = 40;

	let finger = pointer(item);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 80);
	expect(box()).toEqual(rest);
	finger.up();

	// At its top the list cannot scroll toward it, so the drag moves the sheet.
	list.scrollTop = 0;
	finger = pointer(item);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 40);
	expect(box().top - rest.top).toBeCloseTo(30, 0);
	finger.cancel();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a touch inside a scrolled list scrolls it, and the sheet stays', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(DialogHarness, { side: 'bottom', open: true, list: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const list = page.getByTestId('list');
	(list.element() as HTMLElement).scrollTop = 60;
	const selector = list.selector;

	await commands.touch({ type: 'start', to: { selector, x: 0.5, y: 0.3 } });
	for (const y of [0.4, 0.5, 0.6, 0.7])
		await commands.touch({ type: 'move', to: { selector, x: 0.5, y } });
	await commands.touch({ type: 'end' });
	await expect.poll(() => list.element().scrollTop).toBeLessThan(60);
	expect(box()).toEqual(rest);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a press of a pointer whose release was lost starts afresh, and puts back a dragged sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const field = page.getByRole('textbox', { name: 'Name' }).element();

	// No release reaches the sheet after either press.
	pointer(dialog(), 0.5, 0.2).down();
	await drag('bottom', 60);
	expect(box().top - rest.top).toBeCloseTo(60, 0);

	const finger = pointer(field);
	finger.down();
	await expect.poll(() => box().top).toBe(rest.top);
	await finger.move(0, 10);
	await finger.move(0, 120);
	expect(box()).toEqual(rest);
	finger.up();

	const next = await drag('bottom', 40);
	expect(box().top - rest.top).toBeCloseTo(40, 0);
	next.cancel();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a swipe close that the app refuses puts the sheet back', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { side: 'bottom', open: true, hold: true, onOpenChange });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = await drag('bottom', Math.round(rest.height / 2));
	await wait(120);
	finger.up();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	await tick();
	expect(box()).toEqual(rest);
	expect(dialog().hasAttribute('data-dragging')).toBe(false);
	expect(dialog().style.translate).toBe('');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(state()).toHaveTextContent('Open');
});

test('a mouse drag on text leaves the selection to the browser and the sheet in place', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const mouse = viewportMouse();
	const description = content().getByRole('paragraph').element();
	const range = document.createRange();
	range.selectNodeContents(description.firstChild!);
	const line = range.getClientRects()[0];
	const x = line.left + 2;
	const y = line.top + line.height / 2;
	const starts: Event[] = [];
	const record = (event: Event) => starts.push(event);
	document.addEventListener('selectstart', record);
	onTestFinished(() => document.removeEventListener('selectstart', record));

	await mouse(x, y, 'down');
	await mouse(x, y + 12);
	await mouse(x, y + 60);
	expect(box()).toEqual(rest);
	expect(starts.length).toBeGreaterThan(0);
	expect(starts.filter((event) => event.defaultPrevented)).toEqual([]);
	await mouse(x, y + 60, 'up');
	await expect.element(state()).toHaveTextContent('Open');
});

test('with swipe={false}, or on a centered dialog, a drag does nothing', async () => {
	for (const props of [{ side: 'bottom' as const, swipe: false }, { side: undefined }]) {
		const { unmount } = await render(DialogHarness, { ...props, open: true });
		await expect.element(content()).toBeVisible();
		const rest = box();

		const finger = await drag('bottom', 200);
		expect(box()).toEqual(rest);
		expect(dialog().style.translate).toBe('');
		finger.up();
		await expect.element(state()).toHaveTextContent('Open');
		await unmount();
	}
});

test('the grab bar shows on the inner edge of a top or bottom sheet with handle, which gets round inner corners', async () => {
	const sides = [undefined, 'top', 'right', 'bottom'] as const;
	for (const side of sides) {
		for (const handle of [false, true]) {
			const { unmount } = await render(DialogHarness, { side, handle, open: true });
			await expect.element(content()).toBeVisible();
			const node = dialog();
			const bar = node.querySelector(handleSelector);
			const style = getComputedStyle(node);
			const corners = [
				style.borderTopLeftRadius,
				style.borderTopRightRadius,
				style.borderBottomRightRadius,
				style.borderBottomLeftRadius
			];
			const radius = style.getPropertyValue('--palta-radius-lg').trim();
			if (side === 'top') expect(corners).toEqual(['0px', '0px', radius, radius]);
			else if (side === 'bottom') expect(corners).toEqual([radius, radius, '0px', '0px']);
			else if (side) expect(corners).toEqual(['0px', '0px', '0px', '0px']);
			else expect(corners).toEqual(Array(4).fill(radius));

			if (!handle || (side !== 'top' && side !== 'bottom')) {
				expect(bar).toBeNull();
				await unmount();
				continue;
			}
			expect(bar?.getAttribute('aria-hidden')).toBe('true');
			const rect = bar!.getBoundingClientRect();
			const sheet = node.getBoundingClientRect();
			expect(rect.width).toBeGreaterThan(rect.height);
			expect(rect.width).toBeLessThan(sheet.width / 4);
			expect(rect.left + rect.width / 2).toBeCloseTo(sheet.left + sheet.width / 2, 0);
			const inset = side === 'bottom' ? rect.top - sheet.top : sheet.bottom - rect.bottom;
			expect(inset).toBeGreaterThan(0);
			expect(inset).toBeLessThan(16);
			await unmount();
		}
	}
});

test('a swipe that closes the sheet returns focus to the trigger', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { side: 'right', onOpenChange });
	await trigger().click();
	await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();

	const finger = await drag('right', Math.round(box().width / 2));
	await wait(120);
	finger.up();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('after a drag that no click follows, Enter on a button in the sheet still clicks it', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = await drag('bottom', 30);
	await wait(120);
	finger.up();
	await expect.poll(() => box().top).toBe(rest.top);
	(close().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
});

test('an open bottom sheet with a grab bar has no axe violations in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(DialogHarness, {
			side: 'bottom',
			handle: true,
			open: true,
			theme
		});
		await expect.element(content()).toBeVisible();

		const results = await axe.run(container);
		expect(results.violations, theme).toEqual([]);
		const contrast = await axe.run(dialog(), { runOnly: ['color-contrast'] });
		expect(contrast.violations, theme).toEqual([]);
		expect(contrast.incomplete, theme).toEqual([]);
		await unmount();
	}
});
