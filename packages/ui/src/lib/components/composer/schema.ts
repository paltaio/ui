import { Fragment, Schema, Slice, type Node } from 'prosemirror-model';
import {
	isJsonObject,
	isLabelValue,
	isSafeHref,
	lineFeeds,
	normalize,
	oneLine,
	type ComposerValue,
	type LabelInit,
	type LabelValue,
	type Piece
} from '../label/value.js';

const text = (value: unknown) => {
	if (typeof value !== 'string' || value === '')
		throw new RangeError('expected a non-empty string');
};

/** The label fields carried in the clipboard and the drag data. */
const fields = ({ id, kind, text, href, data }: LabelValue) => ({ id, kind, text, href, data });

/** The label of the JSON in a pasted `data-palta-label` attribute, or `null` when it is not one. */
function parseLabel(json: string | null): LabelValue | null {
	if (!json) return null;
	try {
		const label: unknown = { ...JSON.parse(json), type: 'label' };
		return isLabelValue(label) ? label : null;
	} catch {
		return null;
	}
}

/**
 * One paragraph of text, line breaks and labels. A label's fields are its attributes, each
 * checked as it is set, so pasted HTML cannot carry an unsafe link or a malformed label.
 */
export const schema = new Schema({
	nodes: {
		doc: { content: 'paragraph' },
		paragraph: { content: 'inline*', toDOM: () => ['p', 0], parseDOM: [{ tag: 'p' }] },
		text: { group: 'inline' },
		hard_break: {
			inline: true,
			group: 'inline',
			selectable: false,
			leafText: () => '\n',
			toDOM: () => ['br'],
			parseDOM: [{ tag: 'br' }]
		},
		label: {
			inline: true,
			group: 'inline',
			atom: true,
			selectable: true,
			draggable: true,
			attrs: {
				id: { validate: text },
				kind: { validate: text },
				text: { validate: text },
				href: {
					default: null,
					validate: (value: unknown) => {
						if (value !== null && !isSafeHref(value)) throw new RangeError('unsafe href');
					}
				},
				data: {
					default: null,
					validate: (value: unknown) => {
						if (value !== null && !isJsonObject(value)) throw new RangeError('not a JSON object');
					}
				}
			},
			leafText: (node) => node.attrs.text,
			toDOM(node) {
				const label = toLabel(node);
				const json = JSON.stringify(fields(label));
				return label.href
					? ['a', { href: label.href, 'data-palta-label': json }, label.text]
					: ['span', { 'data-palta-label': json }, label.text];
			},
			parseDOM: [
				{
					tag: '[data-palta-label]',
					priority: 60,
					getAttrs(dom) {
						const label = parseLabel(dom.getAttribute('data-palta-label'));
						return label ? attrsOf({ ...label, text: oneLine(label.text) }) : false;
					}
				}
			]
		}
	}
});

export const nodes = schema.nodes;

/** A copy of JSON data, also of data in a reactive proxy. */
const copy = <T>(data: T): T => JSON.parse(JSON.stringify(data));

const attrsOf = (label: LabelValue) => ({
	id: label.id,
	kind: label.kind,
	text: label.text,
	href: label.href ?? null,
	data: label.data === undefined ? null : copy(label.data)
});

/** The label a node holds. */
export function toLabel(node: Node): LabelValue {
	const { id, kind, text, href, data } = node.attrs;
	const label: LabelValue = { type: 'label', id, kind, text };
	if (href !== null) label.href = href;
	if (data !== null) label.data = copy(data);
	return label;
}

/** A label node, with its text on one line. Throws a `RangeError` for a label that is not one. */
export function labelNode(label: LabelInit & { id: string }) {
	const value = { ...label, type: 'label' };
	if (!isLabelValue(value))
		throw new RangeError('Not a label: needs id, kind and text, a safe href and JSON data');
	return nodes.label.create(attrsOf({ ...value, text: oneLine(value.text) }));
}

/** Text nodes and line breaks for a string. */
export function textNodes(value: string): Node[] {
	const out: Node[] = [];
	lineFeeds(value)
		.split('\n')
		.forEach((line, index) => {
			if (index > 0) out.push(nodes.hard_break.create());
			if (line) out.push(schema.text(line));
		});
	return out;
}

/** Inline nodes for pieces. */
const inline = (pieces: Piece[]): Node[] =>
	pieces.flatMap((piece) => (typeof piece === 'string' ? textNodes(piece) : [labelNode(piece)]));

/** The document of a value, in normal form. */
export const toDoc = (value: ComposerValue): Node =>
	nodes.doc.create(null, nodes.paragraph.create(null, inline(normalize(value).pieces)));

/** The value a document holds, in normal form. */
export function toValue(doc: Node): ComposerValue {
	const pieces: Piece[] = [];
	const push = (piece: string) => {
		const last = pieces.at(-1);
		if (typeof last === 'string') pieces[pieces.length - 1] = last + piece;
		else pieces.push(piece);
	};
	doc.firstChild?.forEach((node) => {
		if (node.isText) push(node.text ?? '');
		else if (node.type === nodes.hard_break) push('\n');
		else if (node.type === nodes.label) pieces.push(toLabel(node));
	});
	return { version: 1, pieces };
}

/** Pasted or dropped content as the inline content of one line, its blocks joined by line breaks. */
export function flatten(slice: Slice): Slice {
	const out: Node[] = [];
	let blocks = 0;
	const visit = (fragment: Fragment) =>
		fragment.forEach((node) => {
			if (node.isInline) {
				out.push(node);
				return;
			}
			if (node.isTextblock) {
				if (blocks++ > 0) out.push(nodes.hard_break.create());
				node.forEach((child) => out.push(child));
				return;
			}
			visit(node.content);
		});
	visit(slice.content);
	return new Slice(Fragment.from(out), 0, 0);
}
