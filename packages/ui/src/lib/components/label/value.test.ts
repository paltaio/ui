import { expect, test } from 'vitest';
import {
	emptyValue,
	fromPlainText,
	isComposerValue,
	normalize,
	toPlainText,
	type ComposerValue,
	type LabelValue
} from '../../index.js';

const mention: LabelValue = {
	type: 'label',
	id: 'm1',
	kind: 'mention',
	text: '@ana',
	data: { user: 'u-ana' }
};
const link: LabelValue = {
	type: 'label',
	id: 'k1',
	kind: 'link',
	text: 'the guide',
	href: 'https://example.com/guide'
};
const file: LabelValue = {
	type: 'label',
	id: 'f1',
	kind: 'file',
	text: 'notes.txt',
	data: { upload: 'up-1', size: 120, tags: ['a', { nested: true }], checked: null }
};

const value = (...pieces: ComposerValue['pieces']): ComposerValue => ({ version: 1, pieces });

test('emptyValue is version 1 with no pieces, a new object each call', () => {
	const first = emptyValue();
	expect(first).toEqual({ version: 1, pieces: [] });
	first.pieces.push('typed');
	expect(emptyValue().pieces).toEqual([]);
});

test('toPlainText joins the pieces, each label as its text, line breaks kept', () => {
	expect(toPlainText(value('Hi ', mention, ', read\n', link, ' and ', file))).toBe(
		'Hi @ana, read\nthe guide and notes.txt'
	);
});

test('fromPlainText stores CR LF and CR as LF, and empty text as no pieces', () => {
	expect(fromPlainText('one\r\ntwo\rthree\nfour')).toEqual(value('one\ntwo\nthree\nfour'));
	expect(fromPlainText('')).toEqual(emptyValue());
});

test('normalize merges adjacent strings, drops empty ones, and stores CR LF as LF', () => {
	expect(normalize(value('', 'Hi', ' ', mention, '', 'a\r\nb', 'c', ''))).toEqual(
		value('Hi ', mention, 'a\nbc')
	);
});

test('normalize turns a line break in label text into a space', () => {
	const broken = { ...file, text: 'notes\nfinal.txt' };
	expect(normalize(value('a', broken))).toEqual(value('a', { ...file, text: 'notes final.txt' }));
});

test('normalize gives a repeated label id a new one and keeps both labels', () => {
	const twice = normalize(value(mention, ' ', { ...mention }));
	const labels = twice.pieces.filter((piece) => typeof piece !== 'string');
	expect(labels).toHaveLength(2);
	expect(labels[0]).toEqual(mention);
	expect(labels[1]).toEqual({ ...mention, id: expect.any(String) });
	expect(labels[1].id).not.toBe('');
	expect(labels[1].id).not.toBe(mention.id);
});

test('normalize returns the same object for a normal value and leaves its input untouched', () => {
	const normal = value('Hi ', mention, ' there');
	expect(normalize(normal)).toBe(normal);

	const input = value('Hi', ' ', mention);
	const copy = structuredClone(input);
	normalize(input);
	expect(input).toEqual(copy);
});

test('isComposerValue accepts version 1 values with every label field', () => {
	expect(isComposerValue(emptyValue())).toBe(true);
	expect(isComposerValue(value('Hi ', mention, '\n', link, ' ', file))).toBe(true);
	expect(isComposerValue(value({ ...link, id: 'k2', href: 'mailto:?subject=Notes' }))).toBe(true);
});

test('isComposerValue accepts a value that is not in normal form', () => {
	expect(isComposerValue(value('Hi', '', ' ', mention, { ...mention }))).toBe(true);
});

test('isComposerValue rejects every shape outside version 1, without throwing', () => {
	const invalid: [string, unknown][] = [
		['null', null],
		['a string', 'Hi'],
		['an unknown version', { version: 2, pieces: [] }],
		['pieces that are not an array', { version: 1, pieces: 'Hi' }],
		['a number piece', value(1 as never)],
		['a label without its type', value({ ...mention, type: undefined } as never)],
		['an empty id', value({ ...mention, id: '' })],
		['no kind', value({ ...mention, kind: undefined } as never)],
		['text that is not a string', value({ ...mention, text: 3 } as never)],
		['a javascript: href', value({ ...link, href: 'javascript:alert(1)' })],
		['an href that is not a URL', value({ ...link, href: 'not a url' })],
		['data that is an array', value({ ...file, data: ['up-1'] } as never)],
		['undefined inside data', value({ ...file, data: { tags: [undefined] } } as never)],
		['bytes inside data', value({ ...file, data: { bytes: new Uint8Array(2) } } as never)],
		['a hole inside data', value({ ...file, data: { tags: new Array(1) } } as never)]
	];
	for (const [name, input] of invalid) {
		expect(isComposerValue(input), name).toBe(false);
	}
});
