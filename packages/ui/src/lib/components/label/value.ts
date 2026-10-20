export type JsonValue = string | number | boolean | null | JsonArray | JsonObject;

export interface JsonObject {
	[key: string]: JsonValue;
}

// Interfaces, not inline types: TypeScript compares these recursive types, as it does for the
// type of `$state.snapshot(value)`, without running out of depth.
// oxlint-disable-next-line typescript/no-empty-object-type -- extends Array, see above
export interface JsonArray extends Array<JsonValue> {}

/** One inline label of a composer value. */
export interface LabelValue {
	type: 'label';
	/** Unique within the value, and the same across edits and moves. */
	id: string;
	/** `'file'`, `'mention'`, `'command'`, `'link'`, or a kind the app defines. */
	kind: string;
	/** The plain-text form: a file name, `@name`, `/command`, the text of a link. */
	text: string;
	/** An `http:`, `https:` or `mailto:` URL. */
	href?: string;
	/** The app's payload, such as an upload or user id. */
	data?: JsonObject;
}

/** A label to insert. Without an `id` the composer gives it one. */
export type LabelInit = Omit<LabelValue, 'type' | 'id'> & { id?: string };

/** Text, with `"\n"` for line breaks, or a label. */
export type Piece = string | LabelValue;

export interface ComposerValue {
	version: 1;
	pieces: Piece[];
}

const schemes = new Set(['http:', 'https:', 'mailto:']);

/** Whether `href` is a URL with the `http:`, `https:` or `mailto:` scheme. */
export function isSafeHref(href: unknown): href is string {
	if (typeof href !== 'string') return false;
	try {
		return schemes.has(new URL(href).protocol);
	} catch {
		return false;
	}
}

const isRecord = (input: unknown): input is Record<string, unknown> =>
	typeof input === 'object' && input !== null;

function isPlainObject(input: unknown): input is Record<string, unknown> {
	if (typeof input !== 'object' || input === null) return false;
	const proto = Object.getPrototypeOf(input);
	return proto === Object.prototype || proto === null;
}

function isJson(input: unknown): input is JsonValue {
	if (input === null || typeof input === 'string' || typeof input === 'boolean') return true;
	if (typeof input === 'number') return Number.isFinite(input);
	if (Array.isArray(input)) return Array.from(input).every(isJson);
	return isPlainObject(input) && Object.values(input).every(isJson);
}

/** Whether `input` is a plain object of JSON values, as a label's `data`. */
export const isJsonObject = (input: unknown): input is JsonObject =>
	isPlainObject(input) && isJson(input);

const isText = (input: unknown): input is string => typeof input === 'string' && input !== '';

/** Whether `input` is a label: non-empty `id`, `kind` and `text`, a safe `href`, JSON `data`. */
export function isLabelValue(input: unknown): input is LabelValue {
	if (!isPlainObject(input) || input.type !== 'label') return false;
	if (!isText(input.id) || !isText(input.kind) || !isText(input.text)) return false;
	if (input.href !== undefined && !isSafeHref(input.href)) return false;
	return input.data === undefined || isJsonObject(input.data);
}

/**
 * Whether `input` has the shape of a version 1 value, as storage, the network or another client
 * may hand one over. It checks the shape only; `normalize` gives a value its normal form.
 */
export function isComposerValue(input: unknown): input is ComposerValue {
	if (!isPlainObject(input) || input.version !== 1 || !Array.isArray(input.pieces)) return false;
	return input.pieces.every((piece) => typeof piece === 'string' || isLabelValue(piece));
}

/** Whether two JSON values are equal, objects compared by their keys in any order. */
export function sameJson(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!isRecord(a) || !isRecord(b) || Array.isArray(a) !== Array.isArray(b)) return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every((key) => Object.hasOwn(b, key) && sameJson(a[key], b[key]));
}

/** Whether two values hold the same pieces, label `data` compared as JSON with keys in any order. */
export function sameValue(a: ComposerValue, b: ComposerValue) {
	if (a.version !== b.version || a.pieces.length !== b.pieces.length) return false;
	return a.pieces.every((piece, index) => {
		const other = b.pieces[index];
		if (typeof piece === 'string' || typeof other === 'string') return piece === other;
		return (
			piece.id === other.id &&
			piece.kind === other.kind &&
			piece.text === other.text &&
			piece.href === other.href &&
			sameJson(piece.data, other.data)
		);
	});
}

export const emptyValue = (): ComposerValue => ({ version: 1, pieces: [] });

/** The value as one string, each label as its `text`. */
export const toPlainText = (value: ComposerValue): string =>
	value.pieces.map((piece) => (typeof piece === 'string' ? piece : piece.text)).join('');

/** Sixteen random bytes as hex. `crypto.randomUUID` exists only in secure contexts. */
export function newId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The text with each CR LF and CR as LF. */
export const lineFeeds = (text: string) => text.replace(/\r\n?/g, '\n');

/** The text on one line: each line break becomes a space. */
export const oneLine = (text: string) => text.replace(/\r\n?|\n/g, ' ');

/**
 * The value in normal form: no empty strings, no two strings in a row, line breaks as `"\n"`,
 * no line break in label text, and each label id once (a repeated id gets a new one). Returns
 * `value` itself when it is already in normal form, and never changes it.
 */
export function normalize(value: ComposerValue): ComposerValue {
	const pieces: Piece[] = [];
	const ids = new Set<string>();
	let changed = false;
	for (const piece of value.pieces) {
		if (typeof piece === 'string') {
			const text = lineFeeds(piece);
			const last = pieces.at(-1);
			if (text !== piece || text === '' || typeof last === 'string') changed = true;
			if (text === '') continue;
			if (typeof last === 'string') pieces[pieces.length - 1] = last + text;
			else pieces.push(text);
			continue;
		}
		const text = oneLine(piece.text);
		const id = ids.has(piece.id) ? newId() : piece.id;
		ids.add(id);
		if (text === piece.text && id === piece.id) {
			pieces.push(piece);
			continue;
		}
		changed = true;
		pieces.push({ ...piece, id, text });
	}
	return changed ? { version: 1, pieces } : value;
}

/** A value with the text and no labels, in normal form. */
export const fromPlainText = (text: string): ComposerValue => {
	const normal = lineFeeds(text);
	return { version: 1, pieces: normal === '' ? [] : [normal] };
};
