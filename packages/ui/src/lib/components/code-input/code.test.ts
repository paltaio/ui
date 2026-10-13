import { describe, expect, test } from 'vitest';
import { edit, format, normalize } from './code.js';

describe('normalize', () => {
	test('drops spaces, hyphens and dashes, and upper-cases', () => {
		for (const text of [
			'7k2m 9qab',
			'7K2M-9QAB\n',
			'  7K2M9QAB  ',
			'7k2m\u20139qab',
			'7K2M\u22129QAB'
		])
			expect(normalize(text, 'base32')).toBe('7K2M9QAB');
	});

	test('reads I and L as 1 and O as 0 in base32 only', () => {
		expect(normalize('IL0O', 'base32')).toBe('1100');
		expect(normalize('il0o', 'base32')).toBe('1100');
		expect(normalize('IL0O', 'digits')).toBe('0');
	});

	test('turns full-width characters into ASCII', () => {
		expect(normalize('\uFF17\uFF2B\uFF12\uFF2D\uFF0D\uFF19', 'base32')).toBe('7K2M9');
		expect(normalize('\uFF14\uFF18\uFF12', 'digits')).toBe('482');
	});

	test('drops characters outside the alphabet', () => {
		expect(normalize('7U2*M!', 'base32')).toBe('72M');
		expect(normalize('48a2.9', 'digits')).toBe('4829');
	});
});

describe('format', () => {
	test('joins groups with a space once the next group has a character', () => {
		expect(format('7K2M', 4)).toBe('7K2M');
		expect(format('7K2M9', 4)).toBe('7K2M 9');
		expect(format('7K2M9QAB', 4)).toBe('7K2M 9QAB');
		expect(format('482913', 3)).toBe('482 913');
		expect(format('482913')).toBe('482913');
	});
});

describe('edit', () => {
	const options = { length: 8, group: 4, charset: 'base32' as const, inputType: null };
	const at = (text: string, start: number, end = start) => ({ text, start, end });

	test('typing after a full group adds the separator and puts the caret after the character', () => {
		expect(edit(at('7K2M', 4), '7K2M9', 5, options)).toEqual({
			text: '7K2M 9',
			start: 6,
			end: 6,
			value: '7K2M9'
		});
	});

	test('Backspace after a separator also removes the character before it', () => {
		const result = edit(at('7K2M 9QAB', 5), '7K2M9QAB', 4, {
			...options,
			inputType: 'deleteContentBackward'
		});
		expect(result).toEqual({ text: '7K29 QAB', start: 3, end: 3, value: '7K29QAB' });
	});

	test('Delete before a separator also removes the character after it', () => {
		const result = edit(at('7K2M 9QAB', 4), '7K2M9QAB', 4, {
			...options,
			inputType: 'deleteContentForward'
		});
		expect(result).toEqual({ text: '7K2M QAB', start: 5, end: 5, value: '7K2MQAB' });
	});

	test('without an inputType the side follows where the caret was', () => {
		expect(edit(at('7K2M 9QAB', 5), '7K2M9QAB', 4, options).value).toBe('7K29QAB');
		expect(edit(at('7K2M 9QAB', 4), '7K2M9QAB', 4, options).value).toBe('7K2MQAB');
	});

	test('a full code pasted into a full field replaces it', () => {
		const result = edit(at('7K2M 9QAB', 9), '7K2M 9QABX4PD 77RT', 18, options);
		expect(result).toEqual({ text: 'X4PD 77RT', start: 9, end: 9, value: 'X4PD77RT' });
	});

	const typing = { ...options, inputType: 'insertText' };

	test('a character typed at a caret replaces the character after it', () => {
		expect(edit(at('7K2M 9QAB', 2), '7KZ2M 9QAB', 3, typing)).toEqual({
			text: '7KZM 9QAB',
			start: 3,
			end: 3,
			value: '7KZM9QAB'
		});
		expect(edit(at('7K2M 9QAB', 5), '7K2M Z9QAB', 6, typing).value).toBe('7K2MZQAB');
		expect(edit(at('7K2', 1), '7ZK2', 2, typing)).toEqual({
			text: '7Z2',
			start: 2,
			end: 2,
			value: '7Z2'
		});
		expect(edit(at('7K2M 9QAB', 4), '7K2MZ 9QAB', 5, typing)).toEqual({
			text: '7K2M ZQAB',
			start: 6,
			end: 6,
			value: '7K2MZQAB'
		});
	});

	test('a composed character replaces the character after the caret too', () => {
		const composing = { ...options, inputType: 'insertCompositionText' };
		expect(edit(at('7K2', 0), '\uFF3A7K2', 1, composing).value).toBe('ZK2');
	});

	test('a character typed at the end of a full code is refused', () => {
		expect(edit(at('7K2M 9QAB', 9), '7K2M 9QABZ', 10, typing)).toEqual({
			text: '7K2M 9QAB',
			start: 9,
			end: 9,
			value: '7K2M9QAB'
		});
	});

	test('a character outside the charset typed at a caret replaces nothing', () => {
		expect(edit(at('7K2M 9QAB', 2), '7KU2M 9QAB', 3, typing)).toEqual({
			text: '7K2M 9QAB',
			start: 2,
			end: 2,
			value: '7K2M9QAB'
		});
	});

	test('a character typed over a selection replaces the selection', () => {
		expect(edit(at('7K2M 9QAB', 1, 3), '7ZM 9QAB', 2, typing)).toEqual({
			text: '7ZM9 QAB',
			start: 2,
			end: 2,
			value: '7ZM9QAB'
		});
	});

	test('a paste at a caret inserts, and into a full field is refused', () => {
		const pasting = { ...options, inputType: 'insertFromPaste' };
		expect(edit(at('7K', 1), '7ZQK', 3, pasting).value).toBe('7ZQK');
		expect(edit(at('7K2M 9QAB', 2), '7KZ2M 9QAB', 3, pasting)).toEqual({
			text: '7K2M 9QAB',
			start: 2,
			end: 2,
			value: '7K2M9QAB'
		});
	});

	test('a long paste into an empty field, or over the whole value, keeps the first characters', () => {
		expect(edit(at('', 0), '7K2M9QAB12', 10, options).value).toBe('7K2M9QAB');
		expect(edit(at('7K2M 9QAB', 0, 9), 'X4PD77RT12', 10, options)).toEqual({
			text: 'X4PD 77RT',
			start: 9,
			end: 9,
			value: 'X4PD77RT'
		});
	});

	test('invalid characters are dropped and the caret stays after the last kept character', () => {
		expect(edit(at('7K', 1), '7UK', 2, options)).toEqual({
			text: '7K',
			start: 1,
			end: 1,
			value: '7K'
		});
	});

	test('running it again on its own result changes nothing', () => {
		const first = edit(at('7K2M', 4), '7k2m9', 5, options);
		expect(edit(first, first.text, first.start, options)).toEqual(first);
	});
});
