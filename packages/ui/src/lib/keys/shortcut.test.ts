import { expect, onTestFinished, test, vi } from 'vitest';
import { defineHotkey, parseShortcut } from './shortcut.js';

test('reads modifiers and the key in any case, and space, plus and F-keys by name', () => {
	expect(parseShortcut('mod+shift+K')).toEqual({
		key: 'k',
		mod: true,
		ctrl: false,
		meta: false,
		alt: false,
		shift: true
	});
	expect(parseShortcut('space')).toMatchObject({ key: ' ' });
	expect(parseShortcut('mod+plus')).toMatchObject({ key: '+', mod: true });
	expect(parseShortcut('f12')).toMatchObject({ key: 'F12' });
});

test('Shift with a character other than a letter, and an unknown part, are errors that name the part', () => {
	for (const [value, part] of [
		['shift+1', /holds shift/],
		['ctrl+foo', /\(foo\)/]
	] as const) {
		const result = parseShortcut(value);
		expect(result, value).not.toHaveProperty('key');
		expect(JSON.stringify(result), value).toMatch(part);
	}
});

test('a shortcut with no key is an error that says it has no key', () => {
	for (const value of ['', 'shift', 'ctrl+']) {
		const result = parseShortcut(value);
		expect(result, value).not.toHaveProperty('key');
		const { error } = result as { error: string };
		expect(error, value).toMatch(/has no key/);
		expect(error, value).not.toMatch(/does not know/);
	}
});

test('an empty part is an error that says to write the + key as plus', () => {
	for (const value of ['+', 'mod++']) {
		const result = parseShortcut(value);
		expect(result, value).not.toHaveProperty('key');
		const { error } = result as { error: string };
		expect(error, value).toMatch(/plus/);
		expect(error, value).not.toMatch(/does not know/);
		expect(error, value).not.toContain('()');
	}
});

test('defineHotkey warns in development for keys the browser keeps', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => warn.mockRestore());

	defineHotkey({ id: 'search', keys: 'mod+k' });
	expect(warn).not.toHaveBeenCalled();
	defineHotkey({ id: 'close', keys: 'mod+w' });
	expect(warn).toHaveBeenCalledOnce();
});
