import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { focus } from '../components/shared.test.utils.js';
import ModalHarness from './ModalHarness.test.svelte';
import OverlayHarness from './OverlayHarness.test.svelte';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const fired = (onFire: ReturnType<typeof vi.fn>) => onFire.mock.calls.map(([name]) => name);

test('Escape closes an open Popover before a document shortcut bound earlier, and fires it the next time', async () => {
	const onFire = vi.fn();
	await render(OverlayHarness, { onFire });
	await button('Filters').click();
	const content = page.getByTestId('content');
	await expect.element(content).toHaveAttribute('data-state', 'open');

	await userEvent.keyboard('{Escape}');
	await expect.element(content).not.toBeInTheDocument();
	expect(onFire).not.toHaveBeenCalled();

	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['escape']);
});

test('a key that an element handler prevents fires no shortcut', async () => {
	const onFire = vi.fn();
	await render(OverlayHarness, { onFire });

	focus(button('Prevents'));
	await userEvent.keyboard('{Escape}');
	expect(onFire).not.toHaveBeenCalled();

	focus(button('Outside'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['escape']);
});

test('in a modal dialog only scopes inside it fire, and Escape closes the dialog', async () => {
	const onFire = vi.fn();
	await render(ModalHarness, { onFire });

	focus(button('Region button'));
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	await userEvent.keyboard('{F2}');
	expect(fired(onFire)).toEqual(['region send', 'f2']);

	onFire.mockClear();
	await button('Rename').click();
	focus(button('Save'));
	await expect.element(button('Save')).toHaveFocus();
	await userEvent.keyboard('`');
	await userEvent.keyboard('{F2}');
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(fired(onFire)).toEqual(['dialog save']);

	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByTestId('state')).toHaveTextContent('Closed');
	expect(fired(onFire)).toEqual(['dialog save']);
});
