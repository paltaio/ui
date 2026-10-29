import type { CodeInputCharset } from './types.js';

const alphabets: Record<CodeInputCharset, RegExp> = {
	digits: /[^0-9]/g,
	base32: /[^0-9A-HJKMNP-TV-Z]/g
};

/** Whitespace, the hyphen-minus, the Unicode hyphens and dashes, and the minus sign. */
const separators = /[\s\-\u2010-\u2015\u2212]/gu;

/**
 * The code in a text: full-width characters as ASCII, upper case, no spaces or dashes, and for
 * Crockford base32 `I` and `L` read as 1 and `O` as 0. Other characters are dropped.
 */
export function normalize(text: string, charset: CodeInputCharset) {
	let code = text.normalize('NFKC').toUpperCase().replace(separators, '');
	if (charset === 'base32') code = code.replace(/[IL]/g, '1').replace(/O/g, '0');
	return code.replace(alphabets[charset], '');
}

/** The code in groups of `group` characters joined by a space. */
export function format(code: string, group = 0) {
	if (group <= 0) return code;
	const groups = [];
	for (let start = 0; start < code.length; start += group)
		groups.push(code.slice(start, start + group));
	return groups.join(' ');
}

export interface CodeSelection {
	text: string;
	start: number;
	end: number;
}

export interface CodeEdit extends CodeSelection {
	/** The normalized code. */
	value: string;
}

export interface CodeEditOptions {
	length: number;
	group?: number;
	charset: CodeInputCharset;
	/**
	 * The `inputType` of the `beforeinput` event, `insertCompositionText` for a composition, or
	 * `null` when there was neither.
	 */
	inputType: string | null;
}

/** The text an edit removed from `before` and the text it put in its place in `text`. */
function change(before: CodeSelection, text: string) {
	const { start, end } = before;
	const tail = before.text.length - end;
	if (
		text.length - tail >= start &&
		text.startsWith(before.text.slice(0, start)) &&
		text.endsWith(before.text.slice(end))
	) {
		return {
			at: start,
			removed: before.text.slice(start, end),
			inserted: text.slice(start, text.length - tail)
		};
	}
	const shorter = Math.min(before.text.length, text.length);
	let prefix = 0;
	while (prefix < shorter && before.text[prefix] === text[prefix]) prefix++;
	let suffix = 0;
	while (
		suffix < shorter - prefix &&
		before.text[before.text.length - 1 - suffix] === text[text.length - 1 - suffix]
	)
		suffix++;
	return {
		at: prefix,
		removed: before.text.slice(prefix, before.text.length - suffix),
		inserted: text.slice(prefix, text.length - suffix)
	};
}

/**
 * Turns the raw text of the field after an edit into the formatted text, the caret, and the code.
 * `before` is the text and selection before the edit, `text` and `caret` are after it. Characters
 * typed at a caret replace the characters after it. When an edit would make the code longer than
 * `length`, inserted text that normalizes to exactly `length` characters becomes the code; if the
 * field was empty or the edit replaced the whole code, the first `length` characters are kept; any
 * other edit is refused, and the result is `before`.
 */
export function edit(
	before: CodeSelection,
	text: string,
	caret: number,
	{ length, group = 0, charset, inputType }: CodeEditOptions
): CodeEdit {
	const previous = normalize(before.text, charset);
	const { at, removed, inserted } = change(before, text);
	let code = normalize(text, charset);
	let count = normalize(text.slice(0, caret), charset).length;

	const collapsed = before.start === before.end;
	const typed = inputType === 'insertText' || inputType === 'insertCompositionText';
	if (collapsed && typed && removed === '')
		code = code.slice(0, count) + code.slice(count + normalize(inserted, charset).length);

	// Deleting only a separator also deletes the character on the other side of it.
	if (collapsed && inserted === '' && removed !== '' && normalize(removed, charset) === '') {
		const forward = inputType?.startsWith('delete')
			? inputType === 'deleteContentForward'
			: before.start === at;
		if (forward) code = code.slice(0, count) + code.slice(count + 1);
		else if (count > 0) {
			code = code.slice(0, count - 1) + code.slice(count);
			count--;
		}
	}

	if (code.length > length) {
		const pasted = normalize(inserted, charset);
		if (pasted.length === length) {
			code = pasted;
			count = length;
		} else if (previous === '' || normalize(removed, charset) === previous) {
			code = code.slice(0, length);
			count = Math.min(count, length);
		} else {
			return { text: before.text, start: before.start, end: before.end, value: previous };
		}
	}

	const formatted = format(code, group);
	// Before the next code character, so after a separator that follows the first `count`.
	const position = Math.min(
		group > 0 ? count + Math.floor(count / group) : count,
		formatted.length
	);
	return { text: formatted, start: position, end: position, value: code };
}
