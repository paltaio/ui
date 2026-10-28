import { tick } from 'svelte';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { focus } from '../components/shared.test.utils.js';
import { composingKeydown } from './composition.test.utils.js';
import BindingHarness from './BindingHarness.test.svelte';
import FieldsHarness from './FieldsHarness.test.svelte';
import InternalHarness from './InternalHarness.test.svelte';
import NestedConfigHarness from './NestedConfigHarness.test.svelte';
import NestedHarness from './NestedHarness.test.svelte';
import RepeatHarness from './RepeatHarness.test.svelte';
import ScopesHarness from './ScopesHarness.test.svelte';
import ShadowHarness from './ShadowHarness.test.svelte';
import SwapHarness from './SwapHarness.test.svelte';
import WarnHarness from './WarnHarness.test.svelte';
import type { HotkeyBinding } from './hotkeys.svelte.js';
import { caps, keydown, prevented, send, warnings } from './hotkeys.test.utils.js';
import { defineHotkey, matchesShortcut } from './shortcut.js';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const textbox = (name: string) => page.getByRole('textbox', { name, exact: true });
const fired = (onFire: ReturnType<typeof vi.fn>) => onFire.mock.calls.map(([name]) => name);
/** Moves focus to the body. */
const blur = () => (document.activeElement as HTMLElement | null)?.blur();
const help = (id: string) => {
	const row = document.querySelector(`[data-testid="hotkeys-help"] [data-id="${id}"]`);
	if (!row) throw new Error(`the help list has no row for ${id}`);
	return row;
};

test('a keydown of an input method composition fires nothing and is not prevented', async () => {
	const onFire = vi.fn();
	await render(ScopesHarness, { onFire });
	focus(button('Outside'));

	for (const as of ['safari', 'composing'] as const) {
		const event = composingKeydown(button('Outside').element(), '`', as);
		expect.soft(event.defaultPrevented, as).toBe(false);
	}
	expect(onFire).not.toHaveBeenCalled();

	await userEvent.keyboard('`');
	expect(fired(onFire)).toEqual(['app.log']);
});

test('in a text field only Control or Command shortcuts, Escape and F-keys fire; inText false keeps a binding out', async () => {
	const onFire = vi.fn();
	await render(FieldsHarness, { onFire });
	const seen = prevented();

	await textbox('Name').click();
	await userEvent.keyboard('1');
	await expect.element(textbox('Name')).toHaveValue('1');
	await userEvent.keyboard('{Enter}');
	expect(seen).toEqual([false, false]);
	expect(onFire).not.toHaveBeenCalled();

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(seen.at(-1)).toBe(true);
	await userEvent.keyboard('{Escape}');
	expect(seen.at(-1)).toBe(true);
	expect(fired(onFire)).toEqual(['mod+enter', 'escape']);

	onFire.mockClear();
	await page.getByRole('checkbox', { name: 'Done' }).click();
	await userEvent.keyboard('1');
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['1', 'fields escape']);

	onFire.mockClear();
	await textbox('Notes').click();
	await userEvent.keyboard('1');
	focus(page.getByRole('combobox', { name: 'Choice' }));
	await userEvent.keyboard('1');
	expect(onFire).not.toHaveBeenCalled();
	await expect.element(textbox('Notes')).toHaveValue('1');
});

test('in an editing host only Escape and F-keys fire, and Control or Command shortcuts with inText true', async () => {
	const onFire = vi.fn();
	await render(ScopesHarness, { onFire, page: [{ name: 'pinned digit', shortcut: '1' }] });
	const seen = prevented();
	const editor = textbox('Notes editor');
	await editor.click();

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	await tick();
	expect(seen.at(-1)).toBe(false);
	await userEvent.keyboard('1');
	await expect.element(editor).toHaveTextContent('1');
	expect(onFire).not.toHaveBeenCalled();

	await userEvent.keyboard('{Control>}k{/Control}');
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['editor.link', 'editor.clear']);

	onFire.mockClear();
	focus(button('Outside'));
	await userEvent.keyboard('1');
	expect(fired(onFire)).toEqual(['pinned digit']);
});

test('a focus scope fires while focus is inside it, and a binding made after hotkeyScope belongs to that scope', async () => {
	const onFire = vi.fn();
	await render(ScopesHarness, { onFire });

	focus(button('Clear'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['editor.clear']);

	onFire.mockClear();
	focus(button('Close panel'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['panel.close']);

	onFire.mockClear();
	blur();
	expect(document.activeElement).toBe(document.body);
	await userEvent.keyboard('{Escape}');
	await userEvent.keyboard('1');
	expect(onFire).not.toHaveBeenCalled();
	await userEvent.keyboard('`');
	expect(fired(onFire)).toEqual(['app.log']);
});

test('the inner scope fires first and passes the key outward when its handler returns false', async () => {
	const onFire = vi.fn();
	const gate = { pass: false, active: true };
	await render(NestedHarness, { onFire, gate });

	focus(button('Inner button'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['inner']);

	gate.pass = true;
	onFire.mockClear();
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['inner', 'outer']);
});

test('a page scope fires with focus outside it and loses to a focus scope that holds the target', async () => {
	const onFire = vi.fn();
	await render(NestedHarness, { onFire });

	focus(button('Outside'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['pinned']);

	onFire.mockClear();
	focus(button('Outer button'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['outer']);
});

test('a scope whose when returns false does not fire, read at each keydown', async () => {
	const onFire = vi.fn();
	const gate = { pass: false, active: false };
	await render(NestedHarness, { onFire, gate });
	focus(button('Gated button'));

	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['pinned']);

	gate.active = true;
	onFire.mockClear();
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['gated']);
});

test('a focus scope holds a target inside an open shadow root, and a modal dialog in a shadow root keeps out the document scope', async () => {
	const onFire = vi.fn();
	await render(ShadowHarness, { onFire });
	const inside = page.getByTestId('widget-host').element().shadowRoot?.querySelector('button');
	const dialog = page.getByTestId('dialog-host').element().shadowRoot?.querySelector('dialog');
	if (!inside || !dialog) throw new Error('the shadow roots are empty');

	inside.focus();
	await userEvent.keyboard('{Escape}');
	await userEvent.keyboard('`');
	expect(fired(onFire)).toEqual(['widget', 'log']);

	onFire.mockClear();
	dialog.showModal();
	dialog.querySelector('button')?.focus();
	await userEvent.keyboard('`');
	expect(onFire).not.toHaveBeenCalled();
	dialog.close();
});

test('a nested Config turns off and remaps only inside it', async () => {
	const onFire = vi.fn();
	await render(NestedConfigHarness, { onFire });

	focus(button('Quiet'));
	await userEvent.keyboard('1');
	expect(onFire).not.toHaveBeenCalled();
	focus(button('Loud'));
	await userEvent.keyboard('1');
	expect(fired(onFire)).toEqual(['loud']);

	expect(caps(page.getByTestId('remapped').element())).toEqual(['Alt', 'Enter']);
	expect(caps(page.getByTestId('default').element())).toEqual(['Ctrl', 'Enter']);
});

test('a character key in a focus scope with two tabbable controls warns at its first match, naming its id', async () => {
	const warned = warnings();
	const onFire = vi.fn();
	await render(WarnHarness, { onFire });
	await tick();
	expect(warned().filter((text) => text.includes('toolbar.digit'))).toEqual([]);

	focus(button('Bold'));
	await userEvent.keyboard('1');
	await userEvent.keyboard('1');
	focus(button('Alone'));
	await userEvent.keyboard('2');

	expect(fired(onFire)).toEqual(['toolbar.digit', 'toolbar.digit', 'single.digit']);
	expect(warned().filter((text) => text.includes('toolbar.digit'))).toHaveLength(1);
	expect(warned().filter((text) => text.includes('single.digit'))).toEqual([]);
});

test('matchesShortcut is true for a keydown of the keys in force and false once they are off', async () => {
	let binding: HotkeyBinding | undefined;
	const { rerender } = await render(BindingHarness, {
		shortcut: send,
		hotkeys: { platform: 'other' },
		onBind: (made: HotkeyBinding) => (binding = made)
	});
	const event = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true });
	expect(matchesShortcut(event, binding?.keys ?? null)).toBe(true);

	await rerender({ hotkeys: { platform: 'other', remap: { [send.id]: false } } });
	expect(binding?.keys).toBeNull();
	expect(matchesShortcut(event, binding?.keys ?? null)).toBe(false);
});

test('an internal scope beside consumer content leaves the content its own nearest scope, and a scope inside it is inner', async () => {
	const onFire = vi.fn();
	const gate = { active: false };
	await render(InternalHarness, { onFire, gate });

	focus(button('Widget button'));
	await userEvent.keyboard('{Control>}s{/Control}');
	expect(fired(onFire)).toEqual(['app save']);

	gate.active = true;
	onFire.mockClear();
	await userEvent.keyboard('{Escape}');
	focus(button('App button'));
	await userEvent.keyboard('{Escape}');
	expect(fired(onFire)).toEqual(['internal', 'app escape']);
});

test('characterKeys false turns off character keys in every scope and hides their keys; other shortcuts stay', async () => {
	const onFire = vi.fn();
	const { rerender } = await render(ScopesHarness, { onFire });
	expect(caps(help('app.log'))).toEqual(['`']);

	await rerender({ hotkeys: { platform: 'other', characterKeys: false } });
	blur();
	await userEvent.keyboard('`');
	focus(button('Close panel'));
	await userEvent.keyboard('1');
	expect(onFire).not.toHaveBeenCalled();

	focus(button('Send'));
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(fired(onFire)).toEqual(['editor.send']);

	for (const id of ['app.log', 'panel.tab1']) {
		expect(help(id).querySelector('kbd'), id).toBeNull();
	}
	expect(caps(help('editor.send'))).toEqual(['Ctrl', 'Enter']);
});

test('remap replaces the keys of a definition, and false turns it off, in matching and in Kbd', async () => {
	const onFire = vi.fn();
	const { rerender } = await render(ScopesHarness, {
		onFire,
		hotkeys: { platform: 'other', remap: { 'editor.send': 'alt+enter' } }
	});
	focus(button('Send'));

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(onFire).not.toHaveBeenCalled();
	await userEvent.keyboard('{Alt>}{Enter}{/Alt}');
	expect(fired(onFire)).toEqual(['editor.send']);
	expect(caps(help('editor.send'))).toEqual(['Alt', 'Enter']);

	await rerender({ hotkeys: { platform: 'other', remap: { 'editor.send': false } } });
	onFire.mockClear();
	await userEvent.keyboard('{Alt>}{Enter}{/Alt}');
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(onFire).not.toHaveBeenCalled();
	expect(help('editor.send').querySelector('kbd')).toBeNull();
});

test('a remap that does not parse warns and keeps the default keys', async () => {
	const warned = warnings();
	const onFire = vi.fn();
	await render(ScopesHarness, {
		onFire,
		hotkeys: { platform: 'other', remap: { 'editor.send': 'ctrl+foo' } }
	});
	focus(button('Send'));

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(fired(onFire)).toEqual(['editor.send']);
	expect(caps(help('editor.send'))).toEqual(['Ctrl', 'Enter']);
	expect(warned().some((text) => text.includes('ctrl+foo'))).toBe(true);
});

test('with repeat set, a held key fires on every keydown', async () => {
	const onFire = vi.fn();
	await render(BindingHarness, { shortcut: 'f2', options: { repeat: true }, onFire });
	keydown(document.body, { key: 'F2', code: 'F2' });
	keydown(document.body, { key: 'F2', code: 'F2', repeat: true });
	expect(onFire).toHaveBeenCalledTimes(2);
});

test('once a scope unmounts its bindings stop, and the document scope takes the key', async () => {
	const onFire = vi.fn();
	const { rerender } = await render(ScopesHarness, {
		onFire,
		page: [{ name: 'pinned log', shortcut: '`' }]
	});
	blur();

	await userEvent.keyboard('`');
	expect(fired(onFire)).toEqual(['pinned log']);

	await rerender({ page: [] });
	onFire.mockClear();
	await userEvent.keyboard('`');
	expect(fired(onFire)).toEqual(['app.log']);
});

test('Kbd shows the keys for the platform as nested key caps, and aria-keyshortcuts one form', async () => {
	const definition = defineHotkey({ id: 'search', keys: 'mod+shift+k' });
	const { rerender } = await render(BindingHarness, {
		shortcut: definition,
		hotkeys: { platform: 'other' }
	});
	const outer = () => page.getByTestId('kbd').element().firstElementChild;
	const keyshortcuts = page.getByTestId('keyshortcuts');

	expect(outer()?.tagName).toBe('KBD');
	expect(outer()?.getAttribute('data-slot')).toBe('kbd');
	expect([...(outer()?.children ?? [])].map((cap) => cap.tagName)).toEqual(['KBD', 'KBD', 'KBD']);
	expect(caps(page.getByTestId('kbd').element())).toEqual(['Ctrl', 'Shift', 'K']);
	expect(keyshortcuts.element().textContent).toBe('Control+Shift+K');

	await rerender({ hotkeys: { platform: 'apple' } });
	await expect.poll(() => keyshortcuts.element().textContent).toBe('Meta+Shift+K');
	expect(caps(page.getByTestId('kbd').element())).toEqual(['⇧⌘K']);

	await rerender({ hotkeys: { platform: 'other' }, messages: { keyControl: 'Strg' } });
	expect(caps(page.getByTestId('kbd').element())).toEqual(['Strg', 'Shift', 'K']);
});

test('a held key stops at a binding without repeat: prevented, its handler not called, outer scopes not reached', async () => {
	const onFire = vi.fn();
	await render(RepeatHarness, { onFire });
	const target = button('Inner button').element();

	expect(keydown(target, { key: 'Escape', code: 'Escape' }).defaultPrevented).toBe(true);
	const held = keydown(target, { key: 'Escape', code: 'Escape', repeat: true });
	expect(held.defaultPrevented).toBe(true);
	expect(fired(onFire)).toEqual(['inner']);
});

test('a scope keeps working when its element is replaced while the old one plays an outro', async () => {
	const onFire = vi.fn();
	const { rerender } = await render(SwapHarness, { k: 1, onFire });
	focus(button('Button 1'));
	await userEvent.keyboard('{Escape}');
	expect(onFire).toHaveBeenCalledTimes(1);

	await rerender({ k: 2 });
	await expect.element(page.getByRole('region', { name: 'Region 1' })).not.toBeInTheDocument();
	focus(button('Button 2'));
	await userEvent.keyboard('{Escape}');
	expect(onFire).toHaveBeenCalledTimes(2);
});
