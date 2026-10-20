import { deleteSelection, selectAll } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import type { Node } from 'prosemirror-model';
import { EditorState, Plugin, PluginKey, TextSelection, type Command } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { newId, sameJson } from '../label/value.js';
import { nodes } from './schema.js';
import { matchTrigger, type Trigger } from './trigger.js';

/** A trigger and the query typed after it, from the trigger to the caret. */
export interface Match {
	from: number;
	to: number;
	char: string;
	text: string;
}

interface QueryState {
	match: Match | null;
	/** Where the trigger of a query dismissed with Escape is, while the caret stays in it. */
	dismissed: number | null;
}

/** The text, href and data a label was last given through `updateLabel`. */
export interface LatestAttrs {
	text: string;
	href: string | null;
	data: unknown;
}

export const queryKey = new PluginKey<QueryState>('palta-composer-query');
/** Marks an edit that is one undo step, apart from the edits before and after it. */
export const stepKey = 'palta-composer-step';
/** Marks a selection that is not announced. */
export const quietKey = 'palta-composer-quiet';

/** The ids of the labels in a document, in order. */
export function labelIds(doc: Node): string[] {
	const ids: string[] = [];
	doc.firstChild?.forEach((node) => {
		if (node.type === nodes.label) ids.push(node.attrs.id);
	});
	return ids;
}

/** Where the label with the id is, or `null`. */
export function findLabel(doc: Node, id: string): number | null {
	let found: number | null = null;
	doc.descendants((node, pos) => {
		if (found !== null) return false;
		if (node.type === nodes.label && node.attrs.id === id) found = pos;
		return !node.isInline;
	});
	return found;
}

/** The ids of the labels outside `from` to `to`. */
export function idsOutside(doc: Node, from: number, to: number): Set<string> {
	const ids = new Set<string>();
	doc.descendants((node, pos) => {
		if (node.type === nodes.label && (pos < from || pos >= to)) ids.add(node.attrs.id);
	});
	return ids;
}

/** Whether whitespace or a line break follows the position. */
export function spaceAfter(doc: Node, pos: number) {
	const after = doc.resolve(pos).nodeAfter;
	if (!after) return false;
	if (after.type === nodes.hard_break) return true;
	return after.isText && /^\s/.test(after.text ?? '');
}

/** The open query at the caret: a trigger at a word start, then text with no whitespace. */
function findQuery(state: EditorState, triggers: readonly Trigger[]): Match | null {
	const { selection } = state;
	if (!(selection instanceof TextSelection) || !selection.empty || triggers.length === 0) {
		return null;
	}
	const at = selection.$from;
	const offset = at.parentOffset;
	let start = 0;
	at.parent.forEach((node, nodeOffset) => {
		if (nodeOffset < offset && !node.isText) start = nodeOffset + node.nodeSize;
	});
	const text = at.parent.textBetween(start, offset);
	const found = matchTrigger(text, triggers, start === 0);
	if (!found) return null;
	const base = at.start();
	return { from: base + start + found.index, to: at.pos, char: found.char, text: found.query };
}

/**
 * Finds the open query on each change, keeps a query dismissed with Escape closed while the caret
 * stays in it, marks the query text and puts the placeholder on the empty line.
 */
function queryPlugin(options: {
	triggers(): readonly Trigger[];
	disabled(): boolean;
	queryId: string;
	placeholder(): string | undefined;
}) {
	return new Plugin<QueryState>({
		key: queryKey,
		state: {
			init: (_, state) => ({ match: findQuery(state, options.triggers()), dismissed: null }),
			apply: (tr, previous, _old, state) => {
				const meta = tr.getMeta(queryKey) as { dismiss: number } | undefined;
				let dismissed = meta
					? meta.dismiss
					: previous.dismissed === null
						? null
						: tr.mapping.map(previous.dismissed);
				const found = options.disabled() ? null : findQuery(state, options.triggers());
				if (dismissed !== null && found?.from !== dismissed) dismissed = null;
				return { match: dismissed === null ? found : null, dismissed };
			}
		},
		props: {
			decorations: (state) => {
				const decorations: Decoration[] = [];
				const match = queryKey.getState(state)?.match;
				if (match) {
					decorations.push(
						Decoration.inline(match.from, match.to, {
							nodeName: 'span',
							id: options.queryId,
							'data-slot': 'composer-query'
						})
					);
				}
				const placeholder = options.placeholder();
				const paragraph = state.doc.firstChild;
				if (placeholder && paragraph) {
					decorations.push(
						Decoration.node(0, paragraph.nodeSize, { 'data-placeholder': placeholder })
					);
				}
				return DecorationSet.create(state.doc, decorations);
			}
		}
	});
}

/**
 * Gives a label pasted or dropped beside the label it was copied from a new id, and a label that
 * undo or redo brings back the text, href and data last given for it. Neither is an undo step.
 */
function labelsPlugin(latest: ReadonlyMap<string, LatestAttrs>) {
	return new Plugin({
		appendTransaction: (transactions, _old, state) => {
			if (!transactions.some((tr) => tr.docChanged)) return null;
			let ranges: [number, number][] = [];
			for (const tr of transactions) {
				for (const map of tr.mapping.maps) {
					ranges = ranges.map(([from, to]) => [map.map(from, -1), map.map(to, 1)]);
					map.forEach((_from, _to, from, to) => ranges.push([from, to]));
				}
			}
			const changed = (pos: number) => ranges.some(([from, to]) => from <= pos && pos < to);
			const kept = new Set<string>();
			state.doc.descendants((node, pos) => {
				if (node.type === nodes.label && !changed(pos)) kept.add(node.attrs.id);
			});
			const tr = state.tr;
			const seen = new Set<string>();
			state.doc.descendants((node, pos) => {
				if (node.type !== nodes.label) return;
				let attrs = node.attrs;
				if (changed(pos) && (kept.has(attrs.id) || seen.has(attrs.id))) {
					attrs = { ...attrs, id: newId() };
				}
				seen.add(attrs.id);
				const last = latest.get(attrs.id);
				if (
					last &&
					(last.text !== attrs.text || last.href !== attrs.href || !sameJson(last.data, attrs.data))
				) {
					attrs = { ...attrs, ...last };
				}
				if (attrs !== node.attrs) tr.setNodeMarkup(pos, undefined, attrs);
			});
			return tr.docChanged ? tr.setMeta('addToHistory', false) : null;
		}
	});
}

/** Deletes the selection, or the label next to the caret. */
const remove =
	(dir: -1 | 1): Command =>
	(state, dispatch) => {
		const { selection } = state;
		if (!selection.empty) return deleteSelection(state, dispatch);
		const at = selection.$from;
		const node = dir < 0 ? at.nodeBefore : at.nodeAfter;
		if (node?.type !== nodes.label) return false;
		const from = dir < 0 ? at.pos - 1 : at.pos;
		dispatch?.(state.tr.delete(from, from + 1).scrollIntoView());
		return true;
	};

/** The plugins of a composer's editor: undo history, editing keys, the query, and labels. */
export function plugins(options: {
	triggers(): readonly Trigger[];
	disabled(): boolean;
	queryId: string;
	placeholder(): string | undefined;
	latest: ReadonlyMap<string, LatestAttrs>;
}): Plugin[] {
	return [
		history(),
		keymap({
			'Mod-z': undo,
			'Shift-Mod-z': redo,
			'Mod-y': redo,
			'Mod-a': selectAll,
			Backspace: remove(-1),
			Delete: remove(1)
		}),
		queryPlugin(options),
		labelsPlugin(options.latest)
	];
}
