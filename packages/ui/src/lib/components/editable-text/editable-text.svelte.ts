import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { onTriggerClick } from '../../overlay/trigger.js';

export interface EditableTextOptions {
	value: string;
	readonly editing: boolean;
	readonly disabled: boolean;
	/** Sets `editing` and calls `onEditingChange`. */
	setEditing(editing: boolean): void;
	onCommit(value: string): void;
	onCancel(): void;
}

/** The state one `EditableText.Root` shares with its field and buttons. */
export class EditableTextState {
	readonly #options: EditableTextOptions;
	/** The Field's box. */
	field: HTMLElement | null = null;
	/** The Field's text in view, which takes focus when nothing else can. */
	preview: HTMLElement | null = null;
	/** The Trigger and Cancel elements, in the order they mounted. */
	#buttons: { node: HTMLElement; kind: 'trigger' | 'cancel' }[] = [];
	/** The value when editing started, which a cancel puts back. */
	#initial = '';
	/** The element the user started editing from, until the field opens. */
	#origin: HTMLElement | null = null;
	/** Where the caret goes when the field opens, or the end. */
	#caret: number | null = null;
	/** The element focus goes back to when editing ends. */
	#returnTo: HTMLElement | null = null;

	constructor(options: EditableTextOptions) {
		this.#options = options;
	}

	get value() {
		return this.#options.value;
	}

	set value(value: string) {
		this.#options.value = value;
	}

	get editing() {
		return this.#options.editing;
	}

	get disabled() {
		return this.#options.disabled;
	}

	/** Starts editing for the user, from `origin`, with the caret at `caret` or the end. */
	edit(origin: HTMLElement | null, caret: number | null) {
		if (this.editing || this.disabled) return;
		this.#origin = origin;
		this.#caret = caret;
		this.#options.setEditing(true);
	}

	submit() {
		if (!this.editing) return;
		this.#options.setEditing(false);
		this.#options.onCommit(this.value);
	}

	cancel() {
		if (!this.editing) return;
		this.value = this.#initial;
		this.#options.setEditing(false);
		this.#options.onCancel();
	}

	/**
	 * Called by the field as it mounts, before it takes focus. Remembers the value and where focus
	 * goes back to, and returns the caret offset.
	 */
	opened() {
		this.#initial = this.value;
		const active = document.activeElement;
		this.#returnTo =
			this.#origin ??
			(active instanceof HTMLElement && active !== document.body && !this.field?.contains(active)
				? active
				: null);
		this.#origin = null;
		const caret = this.#caret;
		this.#caret = null;
		return caret;
	}

	/**
	 * Wires a Trigger, whose click starts editing or commits, or a Cancel, whose click cancels.
	 * Returns the cleanup.
	 */
	connect(node: HTMLElement, kind: 'trigger' | 'cancel') {
		this.#buttons.push({ node, kind });
		const stops = [
			() => {
				this.#buttons = this.#buttons.filter((button) => button.node !== node);
			},
			onTriggerClick(node, () => {
				if (kind === 'cancel') this.cancel();
				else if (this.editing) this.submit();
				else this.edit(node, null);
			}),
			// While editing, the field keeps focus through the press, so the click acts first.
			on(node, 'mousedown', (event) => {
				if (this.editing) event.preventDefault();
			}),
			on(node, 'focusout', (event) => this.leave(event))
		];
		return () => {
			for (const stop of stops) stop();
		};
	}

	/** Whether `node` is in the field or one of the buttons. */
	contains(node: Node) {
		return this.field?.contains(node) || this.#buttons.some((button) => button.node.contains(node));
	}

	/**
	 * Commits when focus leaves the field and the buttons for another element of the page. Focus
	 * that leaves the window keeps editing on, and so does a disabled field.
	 */
	leave(event: FocusEvent) {
		if (!this.editing || this.disabled || !document.hasFocus()) return;
		const to = event.relatedTarget;
		if (to instanceof Node && this.contains(to)) return;
		const from = event.target as Node;
		// A microtask: Chromium also fires focusout while it removes a focused element, which is
		// still in the document then, so a field removed while editing would commit. The commit
		// waits for the end of the script, when the element is gone.
		queueMicrotask(() => {
			if (from.isConnected) this.submit();
		});
	}

	/** Where focus goes when editing ends and the focused element goes away. */
	returnTarget() {
		if (this.#returnTo?.isConnected) return this.#returnTo;
		const trigger = this.#buttons.find(({ node, kind }) => kind === 'trigger' && node.isConnected);
		return trigger?.node ?? this.preview;
	}
}

const [getContext, setContext] = createContext<EditableTextState>();

export { setContext as setEditableText };

export function getEditableText(component: string): EditableTextState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside EditableText.Root`);
	}
}
