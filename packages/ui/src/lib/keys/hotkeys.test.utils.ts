import { on } from 'svelte/events';
import { onTestFinished, vi } from 'vitest';
import { defineHotkey } from './shortcut.js';

export const send = defineHotkey({ id: 'editor.send', keys: 'mod+enter', label: 'Send' });
export const clear = defineHotkey({ id: 'editor.clear', keys: 'escape', label: 'Clear' });
export const insertLink = defineHotkey({ id: 'editor.link', keys: 'mod+k', label: 'Insert link' });
export const closePanel = defineHotkey({ id: 'panel.close', keys: 'escape', label: 'Close panel' });
export const tabs = [1, 2, 3].map((n) =>
	defineHotkey({ id: `panel.tab${n}`, keys: String(n), label: `Tab ${n}` })
);
export const toggleLog = defineHotkey({ id: 'app.log', keys: '`', label: 'Toggle log' });

/** Every definition of the Scopes harness, in the order its help list shows them. */
export const definitions = [send, clear, insertLink, closePanel, ...tabs, toggleLog];

/** Dispatches a keydown on the element, as a key press the test builds by hand, and returns it. */
export function keydown(target: EventTarget, init: KeyboardEventInit) {
	const event = new KeyboardEvent('keydown', {
		bubbles: true,
		cancelable: true,
		composed: true,
		...init
	});
	target.dispatchEvent(event);
	return event;
}

/** Records whether each keydown that reaches the window was already prevented. */
export function prevented() {
	const seen: boolean[] = [];
	onTestFinished(on(window, 'keydown', (event) => seen.push(event.defaultPrevented)));
	return seen;
}

/** Spies on `console.warn` until the test ends; returns the warnings as text. */
export function warnings() {
	const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => spy.mockRestore());
	return () => spy.mock.calls.map((args) => args.map(String).join(' '));
}

/** The text of each key cap inside a `Kbd`, in order. */
export const caps = (kbd: Element) =>
	[...kbd.querySelectorAll('[data-slot="kbd-key"]')].map((cap) => cap.textContent?.trim());
