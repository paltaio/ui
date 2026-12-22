import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	alpha,
	computed,
	forcedColors,
	line,
	lines,
	outline,
	resolve
} from '../style.test.utils.js';
import SortableListHarness from './SortableListHarness.test.svelte';
import { focusHandle, handle, list } from './sortable-list.test.utils.js';

const steps = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];
const entries = () => steps.map((label) => ({ id: label.toLowerCase(), label }));

const rows = () => [
	...list().element().querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]')
];
const order = () => rows().map((row) => row.querySelector('[data-testid="label"]')?.textContent);
const row = (name: string) => {
	const found = rows().find(
		(node) => node.querySelector('[data-testid="label"]')?.textContent === name
	);
	if (!found) throw new Error(`no row for ${name}`);
	return found;
};
const status = () =>
	document.querySelector('[data-slot="sortable-list-status"]')?.textContent?.trim() ?? '';
const labels = (items: { label: string }[]) => items.map((item) => item.label);

/** Moves the mouse to a point of an element, as fractions of its box, then presses or releases. */
async function mouse(element: Element, x: number, y: number, button?: 'down' | 'up') {
	await commands.mouse({ to: { selector: page.elementLocator(element).selector, x, y }, button });
}

/** Presses the mouse on the middle of a row's handle. */
async function press(name: string) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await mouse(handle(name).element(), 0.5, 0.5, 'down');
}

test('renders a named list of items, each with a named handle described by the instructions', async () => {
	await render(SortableListHarness);

	await expect.element(list()).toHaveAttribute('data-slot', 'sortable-list');
	expect(list().element().tagName).toBe('UL');
	expect(page.getByRole('listitem').all()).toHaveLength(5);
	expect(rows().every((node) => node.tagName === 'LI')).toBe(true);
	expect(order()).toEqual(steps);
	for (const name of steps) {
		await expect.element(handle(name)).toHaveAttribute('data-slot', 'sortable-list-handle');
		await expect.element(handle(name)).toHaveAttribute('type', 'button');
		await expect
			.element(handle(name))
			.toHaveAccessibleDescription(
				'Press Space or Enter to pick up. Move with the arrow keys, Home, and End. Press Space or Enter to drop, or Escape to cancel.'
			);
	}
	const region = document.querySelector('[data-slot="sortable-list-status"]');
	expect(region?.getAttribute('role')).toBe('status');
	expect(status()).toBe('');
});

test('the live region does not extend a scroller that ends at the list', async () => {
	await render(SortableListHarness);
	const box = list().element().parentElement;
	if (!box) throw new Error('the list has no parent');
	box.style.cssText = 'position: relative; overflow-y: auto';

	expect(box.scrollHeight).toBe(box.clientHeight);
});

test('a handle is named with its label exactly as given', async () => {
	await render(SortableListHarness, { items: [{ id: 'pay', label: 'Pay $&' }] });

	await expect.element(handle('Pay $&')).toBeInTheDocument();
});

test('Space picks up, the arrows move, and Enter drops, keeping focus on the handle', async () => {
	const onReorder = vi.fn();
	const original = entries();
	await render(SortableListHarness, { items: original, onReorder });
	focusHandle('Bravo');

	await userEvent.keyboard(' ');
	expect(status()).toBe('Bravo picked up at position 2 of 5.');
	await expect.element(page.getByLabelText('Note for Bravo')).toHaveAttribute('data-dragging', '');
	expect(row('Bravo').hasAttribute('data-lifted')).toBe(true);
	await expect.element(handle('Bravo')).toHaveAttribute('data-state', 'dragging');

	await userEvent.keyboard('{ArrowDown}');
	expect(order()).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta', 'Echo']);
	expect(status()).toBe('Bravo moved to position 3 of 5.');
	await expect.element(handle('Bravo')).toHaveFocus();
	await expect.element(page.getByLabelText('Note for Bravo')).toHaveAttribute('data-index', '2');

	await userEvent.keyboard('{ArrowDown}');
	expect(order()).toEqual(['Alpha', 'Charlie', 'Delta', 'Bravo', 'Echo']);
	await userEvent.keyboard('{ArrowUp}');
	expect(order()).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta', 'Echo']);
	await expect.element(handle('Bravo')).toHaveFocus();
	expect(onReorder).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	expect(onReorder).toHaveBeenCalledOnce();
	const [next, move] = onReorder.mock.calls[0];
	expect(labels(next)).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta', 'Echo']);
	expect(move).toEqual({ from: 1, to: 2 });
	expect(status()).toBe('Bravo dropped at position 3 of 5.');
	expect(order()).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta', 'Echo']);
	await expect.element(handle('Bravo')).toHaveFocus();
	expect(row('Bravo').hasAttribute('data-lifted')).toBe(false);
	await expect.element(handle('Bravo')).not.toHaveAttribute('data-state');
});

test('Home and End move to the ends, and the arrows stop there', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	focusHandle('Charlie');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{Home}');
	expect(order()).toEqual(['Charlie', 'Alpha', 'Bravo', 'Delta', 'Echo']);
	expect(status()).toBe('Charlie moved to position 1 of 5.');
	await userEvent.keyboard('{ArrowUp}');
	expect(order()).toEqual(['Charlie', 'Alpha', 'Bravo', 'Delta', 'Echo']);
	await userEvent.keyboard('{End}');
	expect(order()).toEqual(['Alpha', 'Bravo', 'Delta', 'Echo', 'Charlie']);
	expect(status()).toBe('Charlie moved to position 5 of 5.');
	await userEvent.keyboard('{ArrowDown}');
	expect(order()).toEqual(['Alpha', 'Bravo', 'Delta', 'Echo', 'Charlie']);
	await expect.element(handle('Charlie')).toHaveFocus();

	await userEvent.keyboard(' ');
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 2, to: 4 });
});

test('Escape puts the item back and keeps focus on its handle', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	focusHandle('Bravo');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{End}');
	expect(order()).toEqual(['Alpha', 'Charlie', 'Delta', 'Echo', 'Bravo']);
	await userEvent.keyboard('{Escape}');
	expect(order()).toEqual(steps);
	expect(status()).toBe('Move canceled. Bravo is back at position 2 of 5.');
	await expect.element(handle('Bravo')).toHaveFocus();
	expect(row('Bravo').hasAttribute('data-lifted')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();

	// The next Space picks it up again rather than dropping it.
	await userEvent.keyboard(' ');
	expect(status()).toBe('Bravo picked up at position 2 of 5.');
});

test('Tab drops the item where it is and moves focus on', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	focusHandle('Alpha');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowDown}');
	await userEvent.tab();
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 0, to: 1 });
	expect(order()).toEqual(['Bravo', 'Alpha', 'Charlie', 'Delta', 'Echo']);
	expect(status()).toBe('Alpha dropped at position 2 of 5.');
	await expect.element(page.getByLabelText('Note for Alpha')).toHaveFocus();
	expect(row('Alpha').hasAttribute('data-lifted')).toBe(false);
});

test('focus leaving the handle drops the item', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	focusHandle('Delta');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowUp}');
	await userEvent.click(page.getByRole('textbox', { name: 'Start' }));
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 3, to: 2 });
	expect(order()).toEqual(['Alpha', 'Bravo', 'Delta', 'Charlie', 'Echo']);
});

test('a reorder replaces the bound array and leaves the old one as it was', async () => {
	const onReorder = vi.fn();
	const original = entries();
	const { rerender } = await render(SortableListHarness, { items: original, onReorder });
	focusHandle('Alpha');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{End}');
	await userEvent.keyboard(' ');
	const [next] = onReorder.mock.calls[0];
	expect(next).not.toBe(original);
	expect(labels(original)).toEqual(steps);
	expect(labels(next)).toEqual(['Bravo', 'Charlie', 'Delta', 'Echo', 'Alpha']);
	expect(next[4]).toBe(original[0]);

	// A new array from the app is not a user action.
	await rerender({ items: entries().reverse() });
	expect(order()).toEqual([...steps].reverse());
	expect(onReorder).toHaveBeenCalledOnce();
});

test('a pick up and drop in place does not report a reorder', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	focusHandle('Charlie');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowDown}');
	await userEvent.keyboard('{ArrowUp}');
	await userEvent.keyboard(' ');
	expect(status()).toBe('Charlie dropped at position 3 of 5.');
	expect(onReorder).not.toHaveBeenCalled();
});

test('move from a control in the row reorders, announces, and keeps the row and its focus', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	const node = row('Delta');
	await userEvent.fill(page.getByLabelText('Note for Delta'), 'draft');

	const button = page.getByRole('button', { name: 'Move Delta to top' });
	await userEvent.click(button);
	expect(order()).toEqual(['Delta', 'Alpha', 'Bravo', 'Charlie', 'Echo']);
	expect(onReorder).toHaveBeenCalledOnce();
	expect(labels(onReorder.mock.calls[0][0])).toEqual(order());
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 3, to: 0 });
	expect(status()).toBe('Delta moved to position 1 of 5.');
	expect(rows()[0]).toBe(node);
	await expect.element(page.getByLabelText('Note for Delta')).toHaveValue('draft');
	await expect.element(button).toHaveFocus();

	// Already at the top, it stays put and reports nothing.
	await userEvent.click(button);
	expect(onReorder).toHaveBeenCalledOnce();
});

test('a text field keeps focus and its selection while its row moves', async () => {
	await render(SortableListHarness);
	const field = page.getByLabelText('Note for Echo');
	await userEvent.fill(field, 'queued text');
	const input = field.element() as HTMLInputElement;
	input.focus();
	input.setSelectionRange(2, 6);
	const node = row('Echo');

	// The move comes from the app while the field has focus.
	const item = row('Echo').querySelector<HTMLButtonElement>('button:not([data-slot])');
	item?.click();
	await expect.poll(order).toEqual(['Echo', 'Alpha', 'Bravo', 'Charlie', 'Delta']);
	expect(rows()[0]).toBe(node);
	await expect.element(field).toHaveFocus();
	expect([input.selectionStart, input.selectionEnd]).toEqual([2, 6]);
});

test('a mouse drag on the handle lifts the row, slides the others, and drops it in its slot', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	const charlie = row('Charlie');

	await press('Alpha');
	await mouse(charlie, 0.5, 0.9);
	await expect.poll(() => row('Alpha').hasAttribute('data-dragging')).toBe(true);
	await expect.element(list()).toHaveAttribute('data-dragging', '');
	expect(row('Alpha').hasAttribute('data-lifted')).toBe(true);
	await expect.poll(() => status()).toBe('Alpha moved to position 3 of 5.');
	// The rows between its place and its slot move up out of its way; the rest stay.
	await expect.poll(() => getComputedStyle(row('Bravo')).translate).not.toBe('none');
	expect(getComputedStyle(row('Charlie')).translate).not.toBe('none');
	expect(getComputedStyle(row('Delta')).translate).toBe('none');
	expect(onReorder).not.toHaveBeenCalled();

	await commands.mouse({ button: 'up' });
	await expect.poll(order).toEqual(['Bravo', 'Charlie', 'Alpha', 'Delta', 'Echo']);
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 0, to: 2 });
	expect(status()).toBe('Alpha dropped at position 3 of 5.');
	await expect.element(list()).not.toHaveAttribute('data-dragging');
	for (const node of rows()) expect(getComputedStyle(node).translate).toBe('none');
	await expect.element(handle('Alpha')).toHaveFocus();
});

test('a drag stays within the list', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	const ul = list().element();

	await press('Delta');
	await mouse(page.getByRole('textbox', { name: 'Start' }).element(), 0.5, 0.5);
	await expect.poll(() => status()).toBe('Delta moved to position 1 of 5.');
	await expect
		.poll(() => row('Delta').getBoundingClientRect().top)
		.toBeCloseTo(ul.getBoundingClientRect().top, 0);
	await mouse(page.getByRole('button', { name: 'After' }).element(), 0.5, 0.5);
	await expect.poll(() => status()).toBe('Delta moved to position 5 of 5.');
	await expect
		.poll(() => row('Delta').getBoundingClientRect().bottom)
		.toBeCloseTo(ul.getBoundingClientRect().bottom, 0);

	await commands.mouse({ button: 'up' });
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 3, to: 4 });
});

test('Escape during a drag puts the row back', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });

	await press('Bravo');
	await mouse(row('Delta'), 0.5, 0.9);
	await expect.poll(() => status()).toBe('Bravo moved to position 4 of 5.');
	await userEvent.keyboard('{Escape}');
	await expect.element(list()).not.toHaveAttribute('data-dragging');
	expect(status()).toBe('Move canceled. Bravo is back at position 2 of 5.');
	await commands.mouse({ button: 'up' });
	expect(order()).toEqual(steps);
	expect(onReorder).not.toHaveBeenCalled();
	for (const node of rows()) expect(getComputedStyle(node).translate).toBe('none');
});

test('a change to the items during a drag puts the row back and drops nothing', async () => {
	const onReorder = vi.fn();
	const { rerender } = await render(SortableListHarness, { onReorder });

	await press('Bravo');
	await mouse(row('Delta'), 0.5, 0.9);
	await expect.poll(() => status()).toBe('Bravo moved to position 4 of 5.');
	await rerender({ items: entries().slice(1) });
	await expect.element(list()).not.toHaveAttribute('data-dragging');
	expect(status()).toBe('Move canceled. Bravo is back at position 1 of 4.');
	await mouse(row('Echo'), 0.5, 0.9);
	await commands.mouse({ button: 'up' });
	expect(onReorder).not.toHaveBeenCalled();
	expect(order()).toEqual(['Bravo', 'Charlie', 'Delta', 'Echo']);
	for (const node of rows()) expect(getComputedStyle(node).translate).toBe('none');
});

test('a click on the handle without moving changes nothing', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });

	await press('Charlie');
	await commands.mouse({ button: 'up' });
	await userEvent.click(handle('Delta'));
	expect(order()).toEqual(steps);
	expect(onReorder).not.toHaveBeenCalled();
	expect(status()).toBe('');
	expect(rows().some((node) => node.hasAttribute('data-lifted'))).toBe(false);
});

test('a touch drag on the handle reorders', async (context) => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder });
	const target = (element: Element, y: number) => ({
		selector: page.elementLocator(element).selector,
		x: 0.5,
		y
	});

	let touching = await commands.touch({ type: 'start', to: target(handle('Echo').element(), 0.5) });
	if (!touching) context.skip('the engine cannot dispatch touch input');
	onTestFinished(async () => {
		if (touching) await commands.touch({ type: 'end' });
	});
	await commands.touch({ type: 'move', to: target(row('Bravo'), 0.1) });
	await expect.poll(() => row('Echo').hasAttribute('data-dragging')).toBe(true);
	await expect.poll(() => status()).toBe('Echo moved to position 2 of 5.');
	touching = false;
	await commands.touch({ type: 'end' });
	await expect.poll(order).toEqual(['Alpha', 'Echo', 'Bravo', 'Charlie', 'Delta']);
	expect(onReorder.mock.calls[0][1]).toEqual({ from: 4, to: 1 });
});

test('a drag near the edge of its scroll container scrolls it', async () => {
	await render(SortableListHarness, { height: '120px' });
	const frame = page.getByTestId('frame').element();
	expect(frame.scrollTop).toBe(0);

	await press('Alpha');
	await mouse(frame, 0.5, 0.98);
	await expect.poll(() => frame.scrollTop).toBeGreaterThan(0);
	await commands.mouse({ button: 'up' });
});

test('disabled turns off the handles, the keys, drags, and move', async () => {
	const onReorder = vi.fn();
	await render(SortableListHarness, { onReorder, disabled: true });

	for (const name of steps) await expect.element(handle(name)).toBeDisabled();
	await expect.element(list()).toHaveAttribute('data-disabled', '');
	expect(getComputedStyle(handle('Alpha').element()).touchAction).toBe('auto');
	await mouse(handle('Alpha').element(), 0.5, 0.5, 'down');
	await mouse(row('Charlie'), 0.5, 0.9);
	await commands.mouse({ button: 'up' });
	await userEvent.click(page.getByRole('button', { name: 'Move Echo to top' }));
	expect(order()).toEqual(steps);
	expect(onReorder).not.toHaveBeenCalled();
	expect(list().element().hasAttribute('data-dragging')).toBe(false);
});

test('a disabled handle takes focus but picks up and drags nothing; move and the other handles still work', async () => {
	await render(SortableListHarness, { items: entries().slice(0, 3), disabledHandles: ['bravo'] });

	(page.getByRole('button', { name: 'Move Alpha to top' }).element() as HTMLElement).focus();
	await userEvent.tab();
	await expect.element(handle('Bravo')).toHaveFocus();
	await expect.element(handle('Bravo')).toHaveAttribute('aria-disabled', 'true');
	expect(getComputedStyle(handle('Bravo').element()).touchAction).toBe('auto');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{Enter}');
	expect(status()).toBe('');

	await press('Bravo');
	await mouse(row('Charlie'), 0.5, 0.9);
	// A drag that started would reach its slot on the next frame, so wait one before the release.
	await new Promise(requestAnimationFrame);
	await commands.mouse({ button: 'up' });
	expect(order()).toEqual(['Alpha', 'Bravo', 'Charlie']);

	focusHandle('Alpha');
	await userEvent.keyboard(' ');
	expect(status()).toBe('Alpha picked up at position 1 of 3.');
	await press('Bravo');
	await expect.element(handle('Bravo')).toHaveFocus();
	await commands.mouse({ button: 'up' });

	await userEvent.click(page.getByRole('button', { name: 'Move Bravo to top' }));
	expect(order()).toEqual(['Bravo', 'Alpha', 'Charlie']);
});

test('reduced motion moves rows at once, even with a duration set', async () => {
	await render(SortableListHarness, { time: '10s', reducedMotion: true });
	focusHandle('Alpha');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowDown}');
	expect(order()).toEqual(['Bravo', 'Alpha', 'Charlie', 'Delta', 'Echo']);
	expect(list().element().getAnimations({ subtree: true })).toEqual([]);
	await userEvent.keyboard('{Escape}');
	expect(list().element().getAnimations({ subtree: true })).toEqual([]);
});

test('prefers-reduced-motion moves rows at once, and a drop settles at once, with times the app set on the root', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(SortableListHarness, {
		time: '10s',
		style: '--palta-sortable-list-time: 10s; --palta-sortable-list-slide: 10s'
	});

	await press('Alpha');
	await mouse(row('Charlie'), 0.5, 0.9);
	await expect.poll(() => status()).toBe('Alpha moved to position 3 of 5.');
	expect(getComputedStyle(row('Bravo')).transitionDuration).toBe('0s');
	await commands.mouse({ button: 'up' });
	await expect.poll(order).toEqual(['Bravo', 'Charlie', 'Alpha', 'Delta', 'Echo']);
	expect(list().element().getAnimations({ subtree: true })).toEqual([]);
	expect(row('Alpha').hasAttribute('data-lifted')).toBe(false);
});

test('a list hidden while a dropped row settles leaves no row lifted', async () => {
	await render(SortableListHarness, { time: '1s' });
	const ul = list().element() as HTMLElement;
	const all = rows();
	const alpha = row('Alpha');

	await press('Alpha');
	await mouse(row('Charlie'), 0.5, 0.9);
	await expect.poll(() => status()).toBe('Alpha moved to position 3 of 5.');
	await commands.mouse({ button: 'up' });
	const settle = () =>
		alpha.getAnimations().find((animation) => !(animation instanceof CSSTransition));
	await expect
		.poll(() => Number(settle()?.currentTime ?? 0), { message: 'the settle plays' })
		.toBeGreaterThan(0);
	expect(alpha.hasAttribute('data-lifted')).toBe(true);
	ul.style.display = 'none';
	await expect.poll(() => alpha.hasAttribute('data-lifted'), { timeout: 3000 }).toBe(false);
	ul.style.display = '';
	expect(all.some((node) => node.hasAttribute('data-lifted'))).toBe(false);
});

test('a held row is raised without growing, and the grip is tertiary until its row has focus', async () => {
	await render(SortableListHarness);
	// The mouse rests away from the rows, so none is hovered.
	await page.getByRole('textbox', { name: 'Start' }).hover();
	const node = row('Bravo');
	const grip = handle('Bravo').element();
	const { width, height } = node.getBoundingClientRect();

	expect(getComputedStyle(grip).color).toBe(resolve('var(--palta-color-content-tertiary)', node));
	expect(getComputedStyle(node).boxShadow).toBe('none');
	focusHandle('Bravo');
	expect(getComputedStyle(grip).color).toBe(resolve('var(--palta-color-content-secondary)', node));

	await userEvent.keyboard(' ');
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('box-shadow', 'var(--palta-shadow-lifted)', node)
	);
	expect(getComputedStyle(node).backgroundImage).toMatch(/^linear-gradient/);
	expect(getComputedStyle(node).backgroundColor).toBe(
		resolve('var(--palta-color-surface-overlay)', node)
	);
	expect(getComputedStyle(node).scale).toBe('none');
	expect(node.getBoundingClientRect().width).toBe(width);
	expect(node.getBoundingClientRect().height).toBe(height);
	expect(getComputedStyle(grip).color).toBe(resolve('var(--palta-color-content-primary)', node));
});

test('the keys turn the grip into up and down arrows while they hold the item; a drag keeps the grip', async () => {
	await render(SortableListHarness);
	const icon = () => handle('Bravo').element().querySelector('svg')?.innerHTML;
	const grip = icon();
	focusHandle('Bravo');

	await userEvent.keyboard(' ');
	expect(icon()).not.toBe(grip);
	await userEvent.keyboard('{ArrowDown}');
	expect(icon()).not.toBe(grip);
	await userEvent.keyboard(' ');
	expect(icon()).toBe(grip);

	await press('Bravo');
	await mouse(row('Delta'), 0.5, 0.9);
	await expect.poll(() => row('Bravo').hasAttribute('data-dragging')).toBe(true);
	expect(icon()).toBe(grip);
	await commands.mouse({ button: 'up' });
});

test('a dragged row floats over a recessed slot, then settles back to the rest look', async () => {
	await render(SortableListHarness);
	const ul = list().element();

	await press('Alpha');
	await mouse(row('Charlie'), 0.5, 0.9);
	await expect.poll(() => row('Alpha').hasAttribute('data-dragging')).toBe(true);
	const node = row('Alpha');
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('box-shadow', 'var(--palta-shadow-popover)', node)
	);
	expect(getComputedStyle(node).scale).toBe('none');
	expect(getComputedStyle(ul, '::before').content).not.toBe('none');
	expect(getComputedStyle(ul, '::before').backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
	expect(getComputedStyle(ul, '::before').boxShadow).toBe('none');

	await commands.mouse({ button: 'up' });
	await expect.poll(() => node.hasAttribute('data-lifted')).toBe(false);
	await expect.poll(() => getComputedStyle(node).boxShadow).toBe('none');
	expect(getComputedStyle(ul, '::before').content).toBe('none');
});

test('on a touch screen the handle is a square as tall as a row, inside its row', async (context) => {
	await render(SortableListHarness);
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true))) {
		context.skip('the engine cannot emulate a touch screen');
	}
	const box = handle('Bravo').element().getBoundingClientRect();
	const height = parseFloat(getComputedStyle(row('Bravo')).getPropertyValue('--palta-row-h'));
	expect(box.height).toBe(height);
	expect(box.width).toBe(height);
	const area = row('Bravo').getBoundingClientRect();
	expect(box.top).toBeGreaterThanOrEqual(area.top);
	expect(box.bottom).toBeLessThanOrEqual(area.bottom);
});

test('has no axe violations in every theme, at rest and with an item picked up', async () => {
	for (const theme of modifiers.theme.contexts) {
		const { container, unmount } = await render(SortableListHarness, { theme });
		expect((await axe.run(container)).violations).toEqual([]);
		focusHandle('Bravo');
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowDown}');
		expect((await axe.run(container)).violations).toEqual([]);
		await unmount();
	}
});

test('in forced colors a hovered handle has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(SortableListHarness);

	await userEvent.hover(handle('Bravo'));
	expect(handle('Bravo').element().matches(':hover')).toBe(true);
	expect(lines(handle('Bravo').element())).toContainEqual(line(system('Highlight')));
});

test('in forced colors a row has a 1px CanvasText edge inside its box, GrayText in a disabled list', async (context) => {
	const system = await forcedColors(context);
	const { rerender } = await render(SortableListHarness);
	expect(outline(row('Bravo'))).toEqual(line(system('CanvasText')));

	await rerender({ disabled: true });
	expect(outline(row('Bravo'))).toEqual(line(system('GrayText')));
});

test("in forced colors an EditableText in a row draws no edge of its own inside the row's edge", async (context) => {
	await forcedColors(context);
	await render(SortableListHarness, { editable: true });
	const text = document.querySelector(
		'[data-slot="sortable-list-item"] [data-slot="editable-text"]'
	);
	if (!text) throw new Error('no EditableText in a row');
	const style = getComputedStyle(text);
	const edge = [style.borderTopStyle, style.borderTopWidth, style.borderTopColor];

	expect(
		style.borderTopStyle !== 'none' &&
			Number.parseFloat(style.borderTopWidth) > 0 &&
			alpha(style.borderTopColor) > 0,
		edge.join(' ')
	).toBe(false);
});
