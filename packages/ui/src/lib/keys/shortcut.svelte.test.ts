import { expect, test } from 'vitest';
import { matchesShortcut, parseShortcut, type ResolvedKeys } from './shortcut.js';

function keys(value: string): ResolvedKeys {
	const result = parseShortcut(value);
	if (!('key' in result)) throw new Error(`${value} does not parse`);
	return result;
}

const matches = (shortcut: string, init: KeyboardEventInit) =>
	matchesShortcut(new KeyboardEvent('keydown', init), keys(shortcut));

test('Shift takes part only for letters: Shift+A matches shift+a and not a', () => {
	const press = { key: 'A', code: 'KeyA', shiftKey: true };
	expect(matches('a', press)).toBe(false);
	expect(matches('shift+a', press)).toBe(true);
});

test('a character typed with Shift matches without it: Shift+/ typing ? matches ?', () => {
	expect(matches('?', { key: '?', code: 'Slash', shiftKey: true })).toBe(true);
});

test('a key that types no ASCII letter or digit matches by its physical key', () => {
	expect(matches('mod+k', { key: 'л', code: 'KeyK', ctrlKey: true })).toBe(true);
	expect(matches('1', { key: '&', code: 'Digit1' })).toBe(true);
});

test('a key that types another ASCII letter matches by the letter, not its position', () => {
	expect(matches('mod+k', { key: 't', code: 'KeyK', ctrlKey: true })).toBe(false);
});

test('AltGraph never matches a shortcut with ctrl or alt', () => {
	const press = {
		key: '@',
		code: 'KeyQ',
		ctrlKey: true,
		altKey: true,
		modifierAltGraph: true
	} as KeyboardEventInit;
	expect(matches('ctrl+alt+q', press)).toBe(false);
});

test('mod matches Control or Command, not both', () => {
	expect(matches('mod+k', { key: 'k', code: 'KeyK', ctrlKey: true, metaKey: true })).toBe(false);
});
