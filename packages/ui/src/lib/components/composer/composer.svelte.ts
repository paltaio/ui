import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import { closeHistory, redo, undo } from 'prosemirror-history';
import {
	EditorState,
	NodeSelection,
	Selection,
	TextSelection,
	type Plugin,
	type Transaction
} from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { createContext, getAllContexts, untrack, type Snippet } from 'svelte';
import { on } from 'svelte/events';
import { MediaQuery, SvelteMap } from 'svelte/reactivity';
import type { Direction } from '../../config/context.js';
import type { Messages } from '../../config/messages.js';
import { splitFiles } from '../../files/accept.js';
import { nameClipboardImage } from '../../files/clipboard.js';
import { isComposing } from '../../keys/composition.js';
import { isTouch, reveal } from '../../overlay/list.js';
import type { HostedLabel } from '../label/host.js';
import {
	emptyValue,
	newId,
	sameValue,
	type ComposerValue,
	type LabelInit,
	type LabelValue
} from '../label/value.js';
import { LabelView, labelViews, type LabelViews } from './label-view.svelte.js';
import { flatten, labelNode, nodes, schema, textNodes, toDoc, toLabel, toValue } from './schema.js';
import {
	findLabel,
	idsOutside,
	labelIds,
	plugins,
	queryKey,
	quietKey,
	spaceAfter,
	stepKey,
	type LatestAttrs,
	type Match
} from './editor.js';
import type { Trigger } from './trigger.js';
import type { ComposerQuery, LabelState } from './types.js';

export interface ComposerOptions {
	readonly value: ComposerValue | undefined;
	/** Writes the value; `notify` calls `onValueChange` too. */
	setValue(value: ComposerValue, notify: boolean): void;
	setQuery(query: ComposerQuery | null): void;
	readonly triggers: readonly Trigger[];
	readonly onSubmit: ((value: ComposerValue) => void) | undefined;
	readonly canSubmit: ((value: ComposerValue) => boolean) | undefined;
	readonly onFiles: ((files: File[]) => LabelInit[] | void) | undefined;
	readonly onReject: ((files: File[]) => void) | undefined;
	readonly accept: string | undefined;
	readonly multiple: boolean;
	readonly label: Snippet<[LabelValue, LabelState]> | undefined;
	readonly disabled: boolean;
	readonly dir: Direction;
	readonly messages: Messages;
}

/** What `Composer.Input` gives the editor. */
export interface InputOptions {
	readonly label: string | undefined;
	readonly labelledBy: string | undefined;
	readonly placeholder: string | undefined;
}

export interface LabelPatch {
	text?: string;
	data?: LabelValue['data'];
	href?: string;
	status?: LabelState['status'];
	progress?: number;
	error?: string;
}

interface ItemEntry {
	disabled(): boolean;
	label(): LabelInit | undefined;
	text(): string | undefined;
	select(event: Event): void;
}

const ready: LabelState = { status: 'ready' };

const sameQuery = (a: ComposerQuery | null, b: ComposerQuery | null) =>
	a === b || (!!a && !!b && a.char === b.char && a.text === b.text);

/**
 * The state of one composer: the editor, the value, the picker's query and items, label upload
 * state, and the status region. `Composer.Root` creates it; `Composer.Input` mounts the editor.
 */
export class ComposerState implements LabelViews {
	readonly pickerId: string;
	readonly queryId: string;
	/** The contexts around the root, which each label rendered in the editor reads. */
	readonly contexts: Map<unknown, unknown>;
	readonly #options: ComposerOptions;

	view: EditorView | null = $state.raw(null);
	/** The value of the document, in normal form. */
	current: ComposerValue = $state.raw(emptyValue());
	/** The query the picker shows, while the editable has focus. */
	match: Match | null = $state.raw(null);
	/** The element of the query text, which the picker is placed against. */
	queryNode: HTMLElement | null = $state.raw(null);
	pickerNode: HTMLElement | null = $state.raw(null);
	/** The option that Enter and Tab commit. */
	highlighted: HTMLElement | null = $state.raw(null);
	readonly items = new SvelteMap<HTMLElement, ItemEntry>();
	readonly states = new SvelteMap<string, LabelState>();
	/** The text of the status region; `statusCount` changes with each announcement. */
	status = $state('');
	statusCount = $state(0);

	/** The labels rendered in the editor, each with its id. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read only in event handlers
	readonly #hosts = new Set<{ id: () => string; label: HostedLabel }>();
	/** The text, href and data each label was last given through `updateLabel`. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read only by the editor
	readonly #latest = new Map<string, LatestAttrs>();
	readonly #coarse = new MediaQuery('(pointer: coarse)', false);
	readonly #plugins: Plugin[];
	/** The value last written or set, which a value from the app is compared with. */
	#known: ComposerValue;
	#input: InputOptions | null = null;
	#query: ComposerQuery | null = null;
	#focused = false;
	#hadFocus = false;
	/** Whether the next edit starts its own undo step. */
	#closeNext = false;
	/** The values of the enabled options, in order, when the highlight was last placed. */
	#optionKey = '';

	/** Call it during component init. */
	constructor(id: string, options: ComposerOptions) {
		this.pickerId = `${id}-picker`;
		this.queryId = `${id}-query`;
		this.#options = options;
		this.contexts = getAllContexts();
		this.#known = options.value ?? emptyValue();
		this.current = toValue(toDoc(this.#known));
		this.#plugins = plugins({
			triggers: () => this.#options.triggers,
			disabled: () => this.disabled,
			queryId: this.queryId,
			placeholder: () => this.#input?.placeholder,
			latest: this.#latest
		});
	}

	get disabled() {
		return this.#options.disabled;
	}

	get dir() {
		return this.#options.dir;
	}

	get messages() {
		return this.#options.messages;
	}

	get snippet() {
		return this.#options.label;
	}

	get empty() {
		return this.current.pieces.length === 0;
	}

	/** Whether the value can be sent: the app's `canSubmit`, else a label or a visible character. */
	get canSubmit() {
		if (this.disabled) return false;
		const check = this.#options.canSubmit;
		if (check) return check(this.current);
		return this.current.pieces.some((piece) => typeof piece !== 'string' || /\S/.test(piece));
	}

	/** Whether the picker is open: a query, and the picker in the DOM. */
	get #pickerOpen() {
		return this.match !== null && this.pickerNode !== null;
	}

	stateOf(id: string): LabelState {
		return this.states.get(id) ?? ready;
	}

	// Label views

	connect(id: () => string, label: HostedLabel) {
		const entry = { id, label };
		this.#hosts.add(entry);
		return () => {
			this.#hosts.delete(entry);
		};
	}

	#host(id: string) {
		for (const entry of this.#hosts) if (entry.id() === id) return entry.label;
		return undefined;
	}

	/** Selects the label, without announcing it. */
	select(id: string) {
		const view = this.view;
		if (!view) return;
		const pos = findLabel(view.state.doc, id);
		if (pos === null) return;
		const { selection } = view.state;
		if (selection instanceof NodeSelection && selection.from === pos) return;
		view.dispatch(
			view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)).setMeta(quietKey, true)
		);
	}

	restore(id: string) {
		const view = this.view;
		if (!view) return null;
		this.select(id);
		view.focus();
		return view.dom;
	}

	/** The label of the node selection, if the selection is one. */
	#selectedHost() {
		const { selection } = this.view?.state ?? {};
		if (!(selection instanceof NodeSelection) || selection.node.type !== nodes.label) return;
		return this.#host(selection.node.attrs.id);
	}

	// Value

	/** Takes a value the app set: unless it holds what the composer last wrote, it replaces all. */
	receive(value: ComposerValue | undefined) {
		// An unset value leaves the document as it is.
		if (value === undefined || sameValue(value, this.#known)) return;
		const doc = toDoc(value);
		this.#known = value;
		this.#replace(doc);
	}

	/** Replaces the document and clears the undo history, with the caret at the end. */
	#replace(doc: PMNode) {
		this.current = toValue(doc);
		const ids = labelIds(doc);
		for (const id of this.states.keys()) if (!ids.includes(id)) this.states.delete(id);
		for (const id of this.#latest.keys()) if (!ids.includes(id)) this.#latest.delete(id);
		this.#closeNext = false;
		const view = this.view;
		if (!view) return;
		view.updateState(this.#createState(doc));
		this.#sync();
	}

	#createState(doc: PMNode) {
		return EditorState.create({ doc, plugins: this.#plugins, selection: Selection.atEnd(doc) });
	}

	#dispatch(tr: Transaction) {
		const view = this.view;
		if (!view) return;
		const before = view.state;
		if (tr.docChanged) {
			const step =
				tr.getMeta(stepKey) === true ||
				tr.getMeta('uiEvent') === 'drop' ||
				labelIds(tr.before).join('\n') !== labelIds(tr.doc).join('\n');
			if (step || this.#closeNext) closeHistory(tr);
			this.#closeNext = step;
		}
		const { state, transactions } = before.applyTransaction(tr);
		view.updateState(state);
		if (transactions.some((each) => each.docChanged)) {
			const value = toValue(state.doc);
			this.current = value;
			this.#known = value;
			this.#options.setValue(value, true);
		}
		this.#announceSelection(before.selection, tr);
		this.#sync();
	}

	// Methods

	insertLabel(...labels: LabelInit[]): string[] {
		const view = this.view;
		if (!view) {
			const taken = this.current.pieces.flatMap((piece) =>
				typeof piece === 'string' ? [] : [piece.id]
			);
			const ids = labels.map((label) => {
				const id = label.id && !taken.includes(label.id) ? label.id : newId();
				taken.push(id);
				return id;
			});
			// Built as nodes first, so a label that is not one throws before anything changes.
			const pieces = labels.flatMap((label, index) => [
				toLabel(labelNode({ ...label, id: ids[index] })),
				' '
			]);
			const doc = toDoc({ version: 1, pieces: [...this.current.pieces, ...pieces] });
			this.#replace(doc);
			this.#known = this.current;
			this.#options.setValue(this.current, true);
			return ids;
		}
		const { selection, doc } = view.state;
		const end = doc.content.size - 1;
		return this.#hadFocus
			? this.#insert(selection.from, selection.to, labels)
			: this.#insert(end, end, labels);
	}

	updateLabel(id: string, patch: LabelPatch) {
		const view = this.view;
		const pos = view ? findLabel(view.state.doc, id) : null;
		const node = pos === null ? null : view?.state.doc.nodeAt(pos);
		if (!view || pos === null || !node) return;
		const changes =
			patch.text !== undefined || patch.data !== undefined || patch.href !== undefined;
		// Built first, so a patch the label's attributes reject throws before anything changes.
		const updated = changes
			? labelNode({
					...toLabel(node),
					text: patch.text ?? node.attrs.text,
					...(patch.href !== undefined && { href: patch.href }),
					...(patch.data !== undefined && { data: patch.data })
				})
			: null;
		if (patch.status !== undefined) {
			this.states.set(id, { status: patch.status, progress: patch.progress, error: patch.error });
		} else if (patch.progress !== undefined || patch.error !== undefined) {
			const previous = this.stateOf(id);
			this.states.set(id, {
				...previous,
				progress: patch.progress ?? previous.progress,
				error: patch.error ?? previous.error
			});
		}
		if (!updated) return;
		const { attrs } = updated;
		this.#latest.set(id, { text: attrs.text, href: attrs.href, data: attrs.data });
		view.dispatch(
			view.state.tr.setNodeMarkup(pos, undefined, attrs).setMeta('addToHistory', false)
		);
	}

	removeLabel(id: string) {
		const view = this.view;
		const pos = view ? findLabel(view.state.doc, id) : null;
		if (!view || pos === null) return;
		view.dispatch(view.state.tr.delete(pos, pos + 1).setMeta(stepKey, true));
	}

	focus() {
		this.view?.focus();
	}

	clear() {
		const empty = emptyValue();
		this.#known = empty;
		this.#replace(toDoc(empty));
		this.#options.setValue(empty, true);
	}

	submit() {
		if (!this.canSubmit) return;
		this.#options.onSubmit?.(this.current);
	}

	/**
	 * Replaces `from` to `to` with the labels, separated by spaces and followed by one unless
	 * whitespace follows, in one undo step, with the caret after them. Returns their ids.
	 */
	#insert(from: number, to: number, labels: LabelInit[]): string[] {
		const view = this.view;
		if (!view || labels.length === 0) return [];
		const { doc } = view.state;
		const taken = idsOutside(doc, from, to);
		const ids = labels.map((label) => {
			const id = label.id && !taken.has(label.id) ? label.id : newId();
			taken.add(id);
			return id;
		});
		const content: PMNode[] = [];
		labels.forEach((label, index) => {
			if (index > 0) content.push(schema.text(' '));
			content.push(labelNode({ ...label, id: ids[index] }));
		});
		this.#replaceWith(from, to, content);
		return ids;
	}

	/** Replaces `from` to `to` with the nodes and a space, in one undo step. */
	#replaceWith(from: number, to: number, content: PMNode[]) {
		const view = this.view;
		if (!view) return;
		const nodesToInsert = spaceAfter(view.state.doc, to) ? content : [...content, schema.text(' ')];
		const tr = view.state.tr.replaceWith(from, to, nodesToInsert);
		const end = from + Fragment.from(nodesToInsert).size;
		tr.setSelection(TextSelection.create(tr.doc, end)).scrollIntoView().setMeta(stepKey, true);
		view.dispatch(tr);
	}

	/** Gives the accepted files to `onFiles` and inserts the labels it returns at `from` to `to`. */
	#takeFiles(files: File[], from: number, to: number) {
		const { onFiles, onReject, accept, multiple } = this.#options;
		const { accepted, rejected } = splitFiles(files, accept, multiple);
		const labels = accepted.length > 0 ? onFiles?.(accepted) : undefined;
		if (rejected.length > 0) onReject?.(rejected);
		if (labels && labels.length > 0) this.#insert(from, to, labels);
	}

	// Picker

	/** Commits an option: the trigger and query become its label or text and a space. */
	#commit(option: HTMLElement, event: Event) {
		const entry = this.items.get(option);
		const match = this.match;
		const view = this.view;
		if (!entry || !match || !view || entry.disabled()) return;
		const label = entry.label();
		const text = entry.text();
		if (label) this.#insert(match.from, match.to, [label]);
		else if (text) this.#replaceWith(match.from, match.to, textNodes(text));
		else view.dispatch(view.state.tr.delete(match.from, match.to).setMeta(stepKey, true));
		entry.select(event);
	}

	/** Registers an option while it is in the DOM. */
	addItem(node: HTMLElement, entry: ItemEntry) {
		untrack(() => this.items.set(node, entry));
		return () =>
			untrack(() => {
				this.items.delete(node);
				if (this.highlighted === node) this.highlighted = null;
			});
	}

	#enabled(): HTMLElement[] {
		return [...this.items.keys()]
			.filter((node) => !this.items.get(node)?.disabled())
			.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1));
	}

	#highlight(option: HTMLElement | undefined) {
		this.highlighted = option ?? null;
		if (option && this.pickerNode) reveal(this.pickerNode, option);
	}

	/**
	 * Highlights the first enabled option when the set of options changes. The picker calls it
	 * after its options mount or unmount.
	 */
	syncHighlight() {
		const options = this.#enabled();
		const key = options.map((node) => node.id).join(' ');
		if (key === this.#optionKey && this.highlighted && options.includes(this.highlighted)) return;
		this.#optionKey = key;
		this.#highlight(options[0]);
	}

	#move(step: 1 | -1) {
		const options = this.#enabled();
		if (options.length === 0) return false;
		const index = this.highlighted ? options.indexOf(this.highlighted) : -1;
		const next =
			index === -1
				? step === 1
					? 0
					: options.length - 1
				: (index + step + options.length) % options.length;
		this.#highlight(options[next]);
		return true;
	}

	/** Listeners of the picker: a press keeps focus in the editable, hover highlights, click commits. */
	attachPicker = (node: HTMLElement) => {
		this.pickerNode = node;
		const optionOf = (event: Event) => {
			const target =
				event.target instanceof Element ? event.target.closest('[role="option"]') : null;
			return target instanceof HTMLElement && this.items.has(target) ? target : null;
		};
		const off = [
			on(node, 'mousedown', (event) => event.preventDefault()),
			on(node, 'pointermove', (event) => {
				const option = optionOf(event);
				if (isTouch(event) || !option || option === this.highlighted) return;
				if (!this.items.get(option)?.disabled()) this.#highlight(option);
			}),
			on(node, 'click', (event) => {
				const option = optionOf(event);
				if (option) this.#commit(option, event);
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.pickerNode === node) this.pickerNode = null;
			this.highlighted = null;
			this.#optionKey = '';
		};
	};

	/**
	 * Announces the text of `Composer.Empty` when it shows, which is when the picker goes from
	 * options, or from closed, to none; options coming back clear it.
	 */
	attachEmpty = (node: HTMLElement) => {
		const text = (node.textContent ?? '').trim();
		untrack(() => this.#announce(text));
		return () =>
			untrack(() => {
				if (this.status === text) this.#announce('');
			});
	};

	// Status

	/** Writes the status region, also when the text equals the text there. */
	#announce(text: string) {
		this.status = text;
		this.statusCount++;
	}

	#announceSelection(previous: Selection, tr: Transaction) {
		const { selection } = this.view?.state ?? {};
		if (!(selection instanceof NodeSelection) || selection.node.type !== nodes.label) return;
		const id = selection.node.attrs.id;
		if (previous instanceof NodeSelection && previous.node.attrs.id === id) return;
		if (tr.docChanged || tr.getMeta('pointer') || tr.getMeta(quietKey) || tr.getMeta('uiEvent')) {
			return;
		}
		const host = this.#host(id);
		const name = host?.name() ?? selection.node.attrs.text;
		const message = host?.hasActions()
			? this.messages.labelSelectedActions
			: this.messages.labelSelected;
		this.#announce(message.replace('{label}', () => name));
	}

	// Editor

	/** The query the picker shows, and the element it is placed against, after each change. */
	#sync() {
		const view = this.view;
		if (!view) return;
		const found = queryKey.getState(view.state)?.match ?? null;
		const match = this.#focused && !this.disabled ? found : null;
		this.match = match;
		const query = match ? { char: match.char, text: match.text } : null;
		if (!sameQuery(query, this.#query)) {
			this.#query = query;
			this.#options.setQuery(query);
		}
		const node = match ? view.dom.querySelector<HTMLElement>(`[data-slot="composer-query"]`) : null;
		if (node !== this.queryNode) this.queryNode = node;
	}

	#attributes() {
		const input = this.#input;
		const attrs: Record<string, string> = {
			role: 'textbox',
			'aria-multiline': 'true',
			'aria-autocomplete': 'list',
			'aria-haspopup': 'listbox',
			spellcheck: 'true',
			autocapitalize: 'sentences',
			autocorrect: 'on',
			class: 'palta-composer-editable',
			'data-slot': 'composer-editable',
			dir: this.dir
		};
		if (input?.label) attrs['aria-label'] = input.label;
		if (input?.labelledBy) attrs['aria-labelledby'] = input.labelledBy;
		if (input?.placeholder) attrs['aria-placeholder'] = input.placeholder;
		// tabindex as well as contenteditable, so a box that scrolls holds focusable content to
		// every accessibility checker.
		if (this.disabled) attrs['aria-disabled'] = 'true';
		else attrs.tabindex = '0';
		return attrs;
	}

	/** Reads the props of the input and the root again, after they change. */
	refresh() {
		this.view?.setProps({});
		this.#sync();
	}

	/**
	 * Brings the editor's selection up to the DOM's. prosemirror-view reads a caret the browser
	 * moved on the next `selectionchange`, which keys pressed in quick succession can run ahead of,
	 * and its arrow and delete handling next to a label works from the editor's selection.
	 */
	#readSelection(view: EditorView) {
		const { selection } = view.state;
		const dom = view.dom.ownerDocument.getSelection();
		if (selection instanceof NodeSelection || !dom?.anchorNode || !dom.focusNode) return;
		if (!view.dom.contains(dom.anchorNode) || !view.dom.contains(dom.focusNode)) return;
		let anchor: number;
		let head: number;
		try {
			anchor = view.posAtDOM(dom.anchorNode, dom.anchorOffset);
			head = view.posAtDOM(dom.focusNode, dom.focusOffset);
		} catch {
			return;
		}
		if (anchor === selection.anchor && head === selection.head) return;
		view.dispatch(
			view.state.tr.setSelection(
				TextSelection.between(view.state.doc.resolve(anchor), view.state.doc.resolve(head))
			)
		);
	}

	/**
	 * Puts the focus end of the DOM selection in the text next to it when it sits between elements,
	 * as it does after Shift+Arrow extends over a label. Firefox does not extend the selection
	 * further from there.
	 */
	#focusInText(view: EditorView, key: string) {
		const dom = view.dom.ownerDocument.getSelection();
		const focus = dom?.focusNode;
		if (!dom || !focus || focus.nodeType === Node.TEXT_NODE || !view.dom.contains(focus)) return;
		const target = view.domAtPos(view.state.selection.head, key === 'ArrowRight' ? 1 : -1);
		if (target.node.nodeType === Node.TEXT_NODE) dom.extend(target.node, target.offset);
	}

	#keydown(view: EditorView, event: KeyboardEvent) {
		if (isComposing(event) || this.disabled) return false;
		const { key, shiftKey } = event;
		const mod = event.ctrlKey || event.metaKey;
		// Keys other than characters may act on the selection: arrows, deletes, cut and copy.
		if (key.length !== 1 || mod) this.#readSelection(view);
		if (shiftKey && (key === 'ArrowLeft' || key === 'ArrowRight')) this.#focusInText(view, key);
		if (this.#pickerOpen) {
			if (key === 'ArrowDown' || key === 'ArrowUp') return this.#move(key === 'ArrowDown' ? 1 : -1);
			if (key === 'Escape' && this.match) {
				// Stopped, so a dialog or popover around the composer stays open.
				event.stopPropagation();
				view.dispatch(view.state.tr.setMeta(queryKey, { dismiss: this.match.from }));
				return true;
			}
			if ((key === 'Enter' || key === 'Tab') && !shiftKey && this.highlighted) {
				this.#commit(this.highlighted, event);
				return true;
			}
		}
		if (key === 'Enter') {
			if (shiftKey || (!mod && this.#coarse.current)) {
				view.dispatch(
					view.state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView()
				);
				return true;
			}
			// A held key repeats its keydown; one press sends once.
			if (!event.repeat) this.submit();
			return true;
		}
		if (key === 'F10' && shiftKey) {
			const host = this.#selectedHost();
			if (!host?.hasActions()) return false;
			if (!host.isOpen()) host.show();
			return true;
		}
		return false;
	}

	/**
	 * The `contextmenu` event of the editable: on a label with actions, or at the editable itself
	 * with such a label selected (the ContextMenu key, a screen reader's menu command), it opens
	 * the label's menu. Others keep the browser's menu.
	 */
	#contextmenu(view: EditorView, event: MouseEvent) {
		const target = event.target instanceof Element ? event.target : null;
		const labelDom = target?.closest('[data-slot="composer-label"]');
		let id: string | undefined;
		if (labelDom && view.dom.contains(labelDom)) id = labelViews.get(labelDom)?.id;
		else if (target === view.dom) {
			const { selection } = view.state;
			if (selection instanceof NodeSelection && selection.node.type === nodes.label) {
				id = selection.node.attrs.id;
			}
		}
		const host = id === undefined ? undefined : this.#host(id);
		if (id === undefined || !host?.hasActions()) return false;
		event.preventDefault();
		this.select(id);
		if (!host.isOpen()) host.show();
		return true;
	}

	/** A paste of files only: the labels from `onFiles` at the selection, or left to the page. */
	#pasteFiles(view: EditorView, event: ClipboardEvent) {
		const data = event.clipboardData;
		const files = Array.from(data?.files ?? []);
		if (!data || files.length === 0 || data.getData('text/plain')) return false;
		// Handled as far as the editor goes: without `onFiles` the paste goes on to the elements
		// around the editor, unprevented.
		if (!this.#options.onFiles) return true;
		event.preventDefault();
		const named = files.map((file) => nameClipboardImage(file, this.messages.pastedImage));
		const { from, to } = view.state.selection;
		this.#takeFiles(named, from, to);
		return true;
	}

	/** Other HTML than the composer's own is pasted as its plain text. */
	#paste(view: EditorView, event: ClipboardEvent) {
		const data = event.clipboardData;
		const html = data?.getData('text/html') ?? '';
		if (!data || !html || html.includes('data-palta-label')) return false;
		const slice = new Slice(Fragment.from(textNodes(data.getData('text/plain'))), 0, 0);
		view.dispatch(
			view.state.tr.replaceSelection(slice).scrollIntoView().setMeta('uiEvent', 'paste')
		);
		return true;
	}

	/** Files dropped onto the editable become labels where they land. */
	#drop(view: EditorView, event: DragEvent) {
		const files = Array.from(event.dataTransfer?.files ?? []);
		if (view.dragging || files.length === 0 || !this.#options.onFiles) return false;
		const size = view.state.doc.content.size;
		// The one place the composer measures: prosemirror-view finds the drop position from the
		// pointer for its own drops and does not pass it to this handler.
		const point = view.posAtCoords({ left: event.clientX, top: event.clientY });
		const pos = Math.min(Math.max(point?.pos ?? view.state.selection.to, 1), size - 1);
		this.#takeFiles(files, pos, pos);
		view.focus();
		return true;
	}

	/** Mounts the editor at the end of `box`; the returned function destroys it. */
	attachInput(box: HTMLElement, input: InputOptions) {
		this.#input = input;
		const view = new EditorView((dom) => box.append(dom), {
			state: this.#createState(toDoc(this.current)),
			dispatchTransaction: (tr) => this.#dispatch(tr),
			editable: () => !this.disabled,
			attributes: () => this.#attributes(),
			nodeViews: { label: (node) => new LabelView(node, this) },
			handleKeyDown: (view, event) => this.#keydown(view, event),
			// The label view selects a label on a right click, before its menu opens.
			handleClick: (_view, _pos, event) => event.button !== 0,
			handleDOMEvents: {
				focus: (view) => {
					this.#focused = true;
					this.#hadFocus = true;
					view.dom.setAttribute('enterkeyhint', this.#coarse.current ? 'enter' : 'send');
					this.#sync();
					return false;
				},
				blur: () => {
					this.#focused = false;
					this.#sync();
					return false;
				},
				contextmenu: (view, event) => this.#contextmenu(view, event),
				paste: (view, event) => this.#pasteFiles(view, event),
				beforeinput: (view, event) => {
					const command =
						event.inputType === 'historyUndo'
							? undo
							: event.inputType === 'historyRedo'
								? redo
								: null;
					if (!command) return false;
					event.preventDefault();
					return command(view.state, view.dispatch);
				}
			},
			handlePaste: (view, event) => this.#paste(view, event),
			handleDrop: (view, event) => this.#drop(view, event),
			transformPasted: (slice) => flatten(slice),
			clipboardTextParser: (text) => new Slice(Fragment.from(textNodes(text)), 0, 0),
			clipboardTextSerializer: (slice) => slice.content.textBetween(0, slice.content.size, '\n')
		});
		this.view = view;
		this.#sync();
		return () => {
			view.destroy();
			if (this.view === view) this.view = null;
			this.#input = null;
			this.match = null;
			this.queryNode = null;
		};
	}
}

const [getContext, setContext] = createContext<ComposerState>();

export { setContext as setComposer };

export function getComposer(component: string): ComposerState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside Composer.Root`);
	}
}
