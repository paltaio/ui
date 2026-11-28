import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { allSides, hitsAround, parkMouse, start, tab } from '../shared.test.utils.js';
import {
	computed,
	forcedColors,
	line,
	lines,
	luminance,
	resolve,
	settle
} from '../style.test.utils.js';
import ToggleGroupHarness from './ToggleGroupHarness.test.svelte';
import ToggleGroupItem from './ToggleGroupItem.svelte';

const toolbar = () => page.getByRole('toolbar', { name: 'Event types' });
/** An item by its label; the count after it is part of the name. */
const item = (label: string) =>
	toolbar().getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) });
const button = (label: string) => item(label).element() as HTMLButtonElement;
const value = () => page.getByTestId('value');
const values = () => value().element().textContent;
const after = () => page.getByRole('button', { name: 'After', exact: true });

/** Exactly one item of the toolbar is a Tab stop, and it is `label`. */
async function expectStop(label: string) {
	await expect.element(item(label)).toHaveAttribute('tabindex', '0');
	const stops = toolbar()
		.element()
		.querySelectorAll('[data-slot="toggle-group-item"][tabindex="0"]');
	expect(stops).toHaveLength(1);
}

/** Records whether each keydown that reaches the document had its default prevented. */
function watchKeys() {
	const prevented: string[] = [];
	const listener = (event: KeyboardEvent) => {
		if (event.defaultPrevented) prevented.push(event.key);
	};
	document.addEventListener('keydown', listener);
	onTestFinished(() => document.removeEventListener('keydown', listener));
	return prevented;
}

test('a click switches an item on and off; value binds both ways, in item order, keeping unknown values', async () => {
	const { rerender } = await render(ToggleGroupHarness);

	await item('Approvals').click();
	await expect.element(item('Approvals')).toHaveAttribute('aria-pressed', 'true');
	await item('Messages').click();
	await expect.element(value()).toHaveTextContent('messages,approvals');
	await item('Approvals').click();
	await expect.element(item('Approvals')).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(values).toBe('messages');

	await rerender({ value: ['errors', 'archived'] });
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(item('Messages')).toHaveAttribute('aria-pressed', 'false');
	await item('Tool calls').click();
	const parts = values()!.split(',');
	expect(parts).toContain('archived');
	expect(parts.filter((part) => part !== 'archived')).toEqual(['tool calls', 'errors']);
});

test('onValueChange reports clicks, and not a value set from outside', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(ToggleGroupHarness, { onValueChange });

	await rerender({ value: ['errors'] });
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await item('Messages').click();
	await item('Errors').click();
	expect(onValueChange.mock.calls).toEqual([[['messages', 'errors']], [['messages']]]);
});

test('the root is a named toolbar of type=button items whose aria-pressed follows value', async () => {
	const { rerender } = await render(ToggleGroupHarness, { value: ['errors'] });

	await expect.element(toolbar()).toHaveAttribute('data-slot', 'toggle-group');
	const items = toolbar().getByRole('button').elements();
	expect(items).toHaveLength(4);
	for (const node of items) {
		expect(node.getAttribute('type')).toBe('button');
		expect(node.dataset.slot).toBe('toggle-group-item');
	}
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(item('Messages')).toHaveAttribute('aria-pressed', 'false');

	await rerender({ value: ['messages'] });
	await expect.element(item('Messages')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'false');
});

test('Tab enters on the first pressed enabled item, skipping a disabled one', async () => {
	await render(ToggleGroupHarness, { value: ['messages', 'errors'], disabledItem: 'messages' });
	await expectStop('Errors');
	await tab(item('Errors'));
});

test('Tab returns to the item focused last, and the stop moves on when that item is disabled or removed', async () => {
	const { rerender } = await render(ToggleGroupHarness, { disabledItem: 'messages' });
	await expectStop('Tool calls');
	await tab(item('Tool calls'));

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Errors')).toHaveFocus();
	await expectStop('Errors');
	await userEvent.tab();
	await expect.element(after()).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(item('Errors')).toHaveFocus();

	await userEvent.tab();
	await rerender({ disabledItem: 'errors' });
	await expectStop('Messages');
	await userEvent.tab({ shift: true });
	await expect.element(item('Messages')).toHaveFocus();

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Tool calls')).toHaveFocus();
	await userEvent.tab();
	await rerender({ removedItem: 'tool calls' });
	await expectStop('Messages');
	await userEvent.tab({ shift: true });
	await expect.element(item('Messages')).toHaveFocus();
	await expect.poll(values).toBe('');
});

test('a click moves the Tab stop to the clicked item even when the click does not focus it', async () => {
	await render(ToggleGroupHarness, { value: ['messages'] });

	// HTMLElement.click() moves no focus, as a click in Safari on macOS does not.
	button('Errors').click();
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await expectStop('Errors');
	await tab(item('Errors'));
});

test('items reordered by a keyed each keep their new order for the Tab stop, the keys and the value', async () => {
	const { rerender } = await render(ToggleGroupHarness);
	await rerender({ reversed: true });

	await expectStop('Approvals');
	await tab(item('Approvals'));
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Errors')).toHaveFocus();
	await userEvent.keyboard('{Home}');
	await expect.element(item('Approvals')).toHaveFocus();

	await item('Messages').click();
	await item('Approvals').click();
	await expect.poll(values).toBe('approvals,messages');
});

test('the arrows move focus with wrap past a disabled item and switch nothing; Home and End reach the ends', async () => {
	await render(ToggleGroupHarness, { value: ['messages'], disabledItem: 'errors' });
	await tab(item('Messages'));
	const prevented = watchKeys();

	const steps: [string, string][] = [
		['{ArrowRight}', 'Tool calls'],
		['{ArrowRight}', 'Approvals'],
		['{ArrowRight}', 'Messages'],
		['{ArrowLeft}', 'Approvals'],
		['{Home}', 'Messages'],
		['{End}', 'Approvals']
	];
	for (const [key, label] of steps) {
		await userEvent.keyboard(key);
		await expect.element(item(label)).toHaveFocus();
		await expectStop(label);
		await expect.poll(values).toBe('messages');
	}
	for (const name of ['Messages', 'Tool calls', 'Errors', 'Approvals']) {
		const pressed = name === 'Messages' ? 'true' : 'false';
		await expect.element(item(name)).toHaveAttribute('aria-pressed', pressed);
	}

	// Up and Down, and any arrow or Home with a modifier, are left to the page.
	prevented.length = 0;
	for (const key of [
		'{ArrowDown}',
		'{ArrowUp}',
		'{Alt>}{ArrowRight}{/Alt}',
		'{Control>}{ArrowRight}{/Control}',
		'{Meta>}{ArrowRight}{/Meta}',
		'{Control>}{Home}{/Control}'
	]) {
		await userEvent.keyboard(key);
		await expect.element(item('Approvals')).toHaveFocus();
	}
	expect(prevented).toEqual([]);
});

test('right to left, ArrowLeft moves to the next item and ArrowRight to the previous one', async () => {
	await render(ToggleGroupHarness, { dir: 'rtl' });
	await tab(item('Messages'));

	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(item('Tool calls')).toHaveFocus();
	await userEvent.keyboard('{ArrowRight}');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Approvals')).toHaveFocus();
});

test('single: a click presses one item and releases the other; a click on the pressed item keeps it, takes the Tab stop and reports nothing', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(ToggleGroupHarness, { type: 'single', onValueChange });

	await item('Errors').click();
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await item('Messages').click();
	await expect.element(item('Messages')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(values).toBe('messages');

	await rerender({ value: 'approvals' });
	await expect.element(item('Approvals')).toHaveAttribute('aria-pressed', 'true');
	await expect.element(item('Messages')).toHaveAttribute('aria-pressed', 'false');
	// HTMLElement.click() moves no focus, so only the press can move the Tab stop off Messages.
	button('Approvals').click();
	await expectStop('Approvals');
	await expect.element(item('Approvals')).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(values).toBe('approvals');
	expect(onValueChange.mock.calls).toEqual([['errors'], ['messages']]);
});

test('single: a value no item has presses no item, also when it contains an item value', async () => {
	await render(ToggleGroupHarness, { type: 'single', value: 'errors-old' });

	for (const name of ['Messages', 'Tool calls', 'Errors', 'Approvals'])
		await expect.element(item(name)).toHaveAttribute('aria-pressed', 'false');
	await expectStop('Messages');
});

test('single: Tab enters on the pressed item, the arrows press nothing, and Space presses the focused item', async () => {
	await render(ToggleGroupHarness, { type: 'single', value: 'errors' });
	await tab(item('Errors'));

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Approvals')).toHaveFocus();
	await expect.poll(values).toBe('errors');
	await userEvent.keyboard(' ');
	await expect.poll(values).toBe('approvals');
});

test('an item that is on stands out from one that is off by its fill and its text', async () => {
	await render(ToggleGroupHarness, { value: ['messages'] });
	await parkMouse();
	const on = button('Messages');
	const off = button('Tool calls');
	await settle(on);
	await settle(off);

	expect((luminance(on) + 0.05) / (luminance(off) + 0.05)).toBeGreaterThanOrEqual(1.35);
	const text = (node: Element) =>
		luminance(
			node,
			getComputedStyle(
				node.querySelector(':scope > span:not([data-slot="toggle-group-item-hit"])')!
			).color
		);
	expect(text(on)).toBeGreaterThan(text(off));
});

test('a disabled item or group ignores clicks and keeps its raised on look with disabled text', async () => {
	const { rerender } = await render(ToggleGroupHarness, {
		value: ['errors'],
		disabledItem: 'errors'
	});

	const errors = button('Errors');
	await expect.element(item('Errors')).toBeDisabled();
	errors.click();
	await expect.element(item('Errors')).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(values).toBe('errors');
	await settle(errors);
	const style = getComputedStyle(errors);
	expect(style.color).toBe(resolve('var(--palta-color-content-disabled)', errors));
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-raised)', errors));

	await rerender({ disabled: true, disabledItem: undefined });
	await expect.element(toolbar()).toHaveAttribute('data-disabled', '');
	for (const name of ['Messages', 'Tool calls', 'Errors', 'Approvals'])
		await expect.element(item(name)).toBeDisabled();
	button('Messages').click();
	await expect.poll(values).toBe('errors');
});

test('an icon-only item is square at both sizes', async () => {
	const { rerender } = await render(ToggleGroupHarness, { icons: true });
	const icons = page.getByRole('toolbar', { name: 'Log view' }).getByRole('button');

	for (const size of ['sm', 'md'] as const) {
		await rerender({ size });
		const nodes = icons.elements();
		expect(nodes).toHaveLength(3);
		for (const node of nodes) {
			const { width, height } = node.getBoundingClientRect();
			expect(width, size).toBe(height);
		}
	}
});

test('a segment takes the pointer 24px tall over its own width, an icon-only one too', async () => {
	await render(ToggleGroupHarness, { size: 'sm', icons: true });
	const segment = button('Tool calls');
	const icon = page.getByRole('button', { name: 'Show timestamps', exact: true }).element();

	expect(segment.getBoundingClientRect().height).toBe(22);
	expect(hitsAround(segment, 0.5)).toMatchObject({ top: true, bottom: true });
	expect(hitsAround(segment, 1)).toMatchObject({ right: false, left: false });
	expect(hitsAround(segment, 2)).toEqual(allSides(false));
	// 22px wide, under the hit size: only `inset-inline: 0` keeps the area to its width.
	expect(icon.getBoundingClientRect().width).toBe(22);
	expect(hitsAround(icon, 0.5)).toMatchObject({ top: true, right: false, bottom: true });
	expect(hitsAround(icon, 1)).toMatchObject({ right: false, left: false });
});

test('a segment labeled by plain text has the label look, not the count look', async () => {
	await render(ToggleGroupHarness, { density: true });
	const segment = page.getByRole('button', { name: 'Compact', exact: true }).element();
	const style = getComputedStyle(segment);

	expect(style.color).toBe(resolve('var(--palta-color-content-secondary)', segment));
	expect(style.fontWeight).toBe(computed('font-weight', 'var(--palta-weight-medium)', segment));
});

test('warns in development when the toolbar or an icon-only item has no name', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { unmount } = await render(ToggleGroupHarness, {
		icons: true,
		unnamedIcon: true,
		unnamedGroup: true
	});

	expect(warn).toHaveBeenCalledWith(expect.stringMatching(/ToggleGroup\.Root.*aria-label/));
	expect(warn).toHaveBeenCalledWith(expect.stringMatching(/ToggleGroup\.Item.*aria-label/));
	await unmount();

	warn.mockClear();
	await render(ToggleGroupHarness, { icons: true });
	expect(warn).not.toHaveBeenCalled();
});

test('an item outside ToggleGroup.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(ToggleGroupItem, { value: 'messages' })).rejects.toThrow(
		'ToggleGroup.Item must be inside ToggleGroup.Root'
	);
});

test('every state has no axe violations, contrast included, in every theme', async () => {
	// Wide enough that no label is cut, so axe can measure every contrast.
	const width = innerWidth,
		height = innerHeight;
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(1024, 768);
	await expectNoAxe(
		ToggleGroupHarness,
		[
			{ value: ['messages', 'errors'], icons: true },
			{ value: ['errors'], disabledItem: 'errors', size: 'sm' },
			{ value: ['errors'], disabled: true }
		],
		{
			contrast: true,
			prepare: async () => {
				await start().click();
				await userEvent.tab();
			}
		}
	);
});

test('in forced colors a hovered item that is off has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ToggleGroupHarness, { value: [] });

	await userEvent.hover(item('Errors'));
	expect(button('Errors').matches(':hover')).toBe(true);
	expect(lines(button('Errors'))).toContainEqual(line(system('Highlight')));
});
