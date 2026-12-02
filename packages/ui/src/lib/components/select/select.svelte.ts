import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap } from 'svelte/reactivity';
import type { Direction } from '../../config/context.js';
import { isComposing } from '../../keys/composition.js';
import { swallowClick } from '../../overlay/floating.svelte.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { isTouch, reveal, Typeahead } from '../../overlay/list.js';

export interface SelectOptions {
	readonly value: string | undefined;
	/** Called when the user chooses an item with another value. */
	setValue(value: string): void;
	/** The value the select started with. */
	readonly initial: string | undefined;
	/** Puts back the value the select started with, as `form.reset()` does. */
	reset(): void;
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly name: string | undefined;
	readonly required: boolean;
	readonly disabled: boolean;
	/** The direction the list is placed by. */
	readonly dir: Direction;
	/** The `dir` of the root, set on the list. Without it the list takes the direction around it. */
	readonly rootDir: Direction | undefined;
	/** The label of each value, known before any item mounts. */
	readonly items: readonly { value: string; label: string }[] | undefined;
}

const optionSelector = '[role="option"]';

/** Items PageUp and PageDown move by. */
const pageSize = 10;

const isEnabled = (option: HTMLElement) => !option.hasAttribute('data-disabled');

/**
 * One select. Focus stays on the trigger while the list is open: the highlighted option is its
 * `aria-activedescendant`, and the trigger handles every key.
 */
export class SelectState {
	readonly triggerId: string;
	readonly contentId: string;
	readonly #options: SelectOptions;
	/** The open list and every layer open from inside it. */
	readonly layer: Layer;

	triggerNode: HTMLElement | null = $state(null);
	contentNode: HTMLElement | null = $state(null);
	/** The option the keyboard acts on, in the open list. */
	highlighted: HTMLElement | null = $state(null);
	/** The label of each value whose item has mounted, kept after the list closes. */
	readonly labels = new SvelteMap<string, string>();
	/** The size of the trigger, which the list text takes. `Select.Trigger` sets it. */
	triggerSize: () => 'sm' | 'md' = $state(() => 'md');

	/** The disabled option under the pointer, where the arrow keys go on from. */
	#anchor: HTMLElement | null = null;
	/** Whether the list opens at the typeahead match of the letters typed on the closed trigger. */
	#searchOnOpen = false;
	/** Whether a pointer opened the list, which then highlights only a selected option. */
	#pointerOpen = false;
	readonly #typeahead = new Typeahead();
	/** The element the current press started on, while the list is open. */
	#pressStart: Element | null = null;
	/** Removes the listeners that wait for the current press to end. */
	#offPress: (() => void) | null = null;

	/** Call it during component init. */
	constructor(id: string, options: SelectOptions) {
		this.triggerId = `${id}-trigger`;
		this.contentId = `${id}-content`;
		this.#options = options;
		this.layer = new Layer(getLayer(), () => this.open);
	}

	get value() {
		return this.#options.value;
	}

	get initial() {
		return this.#options.initial;
	}

	get open() {
		return this.#options.open;
	}

	get name() {
		return this.#options.name;
	}

	get required() {
		return this.#options.required;
	}

	get disabled() {
		return this.#options.disabled;
	}

	get dir() {
		return this.#options.dir;
	}

	get rootDir() {
		return this.#options.rootDir;
	}

	/**
	 * The label of the selected value: from `items`, else from its item once mounted, else the value
	 * itself. `undefined` while there is no value.
	 */
	get label() {
		const value = this.value;
		if (!value) return undefined;
		const item = this.#options.items?.find((entry) => entry.value === value);
		return item?.label ?? this.labels.get(value) ?? value;
	}

	show(pointer = false) {
		if (this.disabled) return;
		this.#pointerOpen = pointer;
		this.#options.setOpen(true);
	}

	hide() {
		this.#options.setOpen(false);
	}

	choose(option: HTMLElement) {
		const value = option.dataset.value;
		if (!isEnabled(option) || value === undefined) return;
		if (value !== this.value) this.#options.setValue(value);
		this.hide();
	}

	/**
	 * Highlights the typeahead match of the letters typed on the closed trigger, or the option of
	 * the selected value, or, unless a pointer opened the list, the first enabled option. The
	 * content calls it once the open list is in the DOM.
	 */
	highlightOnOpen() {
		const search = this.#searchOnOpen;
		const pointer = this.#pointerOpen;
		this.#searchOnOpen = false;
		this.#pointerOpen = false;
		const options = this.#enabled();
		const option =
			(search ? this.#match(options, this.value) : undefined) ??
			options.find((node) => node.dataset.value === this.value) ??
			(pointer ? undefined : options[0]);
		this.#highlight(option, false);
	}

	/**
	 * Scrolls the list so the highlighted option is in its middle. The content calls it once the
	 * list has its size.
	 */
	revealHighlighted() {
		if (this.highlighted && this.contentNode) reveal(this.contentNode, this.highlighted, true);
	}

	#highlight(option: HTMLElement | undefined, scroll = true) {
		if (!option) return;
		this.highlighted = option;
		this.#anchor = null;
		if (scroll && this.contentNode) reveal(this.contentNode, option);
	}

	#enabled(): HTMLElement[] {
		const node = this.contentNode;
		if (!node) return [];
		return [...node.querySelectorAll<HTMLElement>(optionSelector)].filter(isEnabled);
	}

	/** The typeahead match after the option of `current`. */
	#match(options: HTMLElement[], current: string | undefined) {
		const index = options.findIndex((option) => option.dataset.value === current);
		return this.#typeahead.match(
			options,
			index,
			(option) => this.labels.get(option.dataset.value ?? '') ?? ''
		);
	}

	#keydown(event: KeyboardEvent) {
		if (event.defaultPrevented || this.disabled || isComposing(event)) return;
		const { key } = event;
		const printable = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

		if (!this.open) {
			const opens =
				key === 'Enter' ||
				key === 'ArrowDown' ||
				key === 'ArrowUp' ||
				(key === ' ' && !this.#typeahead.typing);
			if (!opens && !printable) return;
			event.preventDefault();
			// A held key repeats its keydown; only the first one opens the list.
			if (event.repeat) return;
			if (!opens) {
				this.#typeahead.type(key);
				this.#searchOnOpen = true;
			}
			this.show();
			return;
		}

		const options = this.#enabled();
		const current = this.highlighted;
		const anchor = this.#anchor;
		// A hovered disabled option sits half a step after the enabled option before it.
		const index = current
			? options.indexOf(current)
			: anchor
				? options.filter(
						(option) => anchor.compareDocumentPosition(option) & Node.DOCUMENT_POSITION_PRECEDING
					).length - 0.5
				: -1;
		const move = (to: number) => {
			event.preventDefault();
			this.#highlight(options[Math.max(0, Math.min(options.length - 1, to))]);
		};

		switch (key) {
			case 'Tab':
				// Not prevented: the browser moves focus on from the trigger.
				this.hide();
				return;
			case 'Escape':
				// Prevented, so a dialog around the select stays open.
				event.preventDefault();
				event.stopPropagation();
				this.hide();
				return;
			case 'ArrowDown':
				move(index === -1 ? 0 : Math.floor(index) + 1);
				return;
			case 'ArrowUp':
				move(index === -1 ? options.length - 1 : Math.ceil(index) - 1);
				return;
			case 'Home':
				move(0);
				return;
			case 'End':
				move(options.length - 1);
				return;
			case 'PageDown':
				move(index === -1 ? 0 : Math.floor(index) + pageSize);
				return;
			case 'PageUp':
				move(index === -1 ? 0 : Math.ceil(index) - pageSize);
				return;
		}

		if (key === 'Enter' || (key === ' ' && !this.#typeahead.typing)) {
			event.preventDefault();
			if (current && !event.repeat) this.choose(current);
			return;
		}

		if (printable) {
			event.preventDefault();
			this.#typeahead.type(key);
			this.#highlight(this.#match(options, current?.dataset.value));
		}
	}

	/**
	 * Listeners for the trigger. A mouse or pen press opens the list, so a drag from the trigger can
	 * end on an option; a tap opens it on its click. A click from a key or a label only focuses the
	 * trigger: the keys open the list on keydown.
	 */
	attachTrigger = (node: HTMLElement) => {
		this.triggerNode = node;
		let touched = false;
		const off = [
			on(node, 'pointerdown', (event) => {
				touched = isTouch(event);
				if (touched || event.button !== 0 || event.ctrlKey || this.disabled) return;
				// No text selection by the drag, and focus moves only by the call below.
				event.preventDefault();
				node.focus({ preventScroll: true, focusVisible: false });
				if (this.open) {
					this.hide();
					return;
				}
				this.#pressFrom(node);
				this.show(true);
			}),
			// A touch that turns into a scroll ends here, with no click to clear the flag.
			on(node, 'pointercancel', () => (touched = false)),
			on(node, 'keydown', (event) => {
				touched = false;
				this.#keydown(event);
			}),
			on(node, 'click', () => {
				const tap = touched;
				touched = false;
				node.focus({ preventScroll: true });
				if (!tap || this.disabled) return;
				if (this.open) this.hide();
				else this.show(true);
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#endPress();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	};

	/** Listeners for the open list. Presses in it keep focus on the trigger. */
	attachContent = (node: HTMLElement) => {
		this.contentNode = node;
		const optionOf = (event: Event) => {
			const target = event.target instanceof Element ? event.target.closest(optionSelector) : null;
			return target instanceof HTMLElement && node.contains(target) ? target : null;
		};
		const off = [
			this.layer.attach(node),
			on(node, 'mousedown', (event) => event.preventDefault()),
			// The pointer over an option highlights it. Over a disabled one nothing is highlighted, and
			// the arrow keys go on from there.
			on(node, 'pointermove', (event) => {
				const option = optionOf(event);
				if (isTouch(event) || !option || !this.open) return;
				if (option === this.highlighted || option === this.#anchor) return;
				if (isEnabled(option)) {
					this.#highlight(option, false);
					return;
				}
				this.highlighted = null;
				this.#anchor = option;
			}),
			// A press that started elsewhere, such as on the trigger, chooses the option it ends on.
			on(node, 'pointerup', (event) => {
				const option = optionOf(event);
				const start = this.#pressStart;
				if (event.button !== 0 || !option || !start || option.contains(start) || !this.open) return;
				this.choose(option);
			}),
			on(node, 'click', (event) => {
				const option = optionOf(event);
				if (option && this.open) this.choose(option);
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.contentNode === node) this.contentNode = null;
		};
	};

	/**
	 * Listeners for the form input: focus on it, as when the browser reports a missing value, goes to
	 * the trigger, and a reset of its form puts back the starting value.
	 */
	attachFormInput = (node: HTMLInputElement) => {
		const off = [on(node, 'focus', () => this.triggerNode?.focus())];
		if (node.form) off.push(on(node.form, 'reset', () => this.#options.reset()));
		return () => {
			for (const stop of off) stop();
		};
	};

	/** Remembers the element a press started on until the press ends, wherever it ends. */
	#pressFrom(start: Element | null) {
		this.#pressStart = start;
		if (this.#offPress) return;
		// After the listeners of the element the press ended on.
		const end = () => this.#endPress();
		const off = [
			on(window, 'pointerup', end, { once: true }),
			on(window, 'pointercancel', end, { once: true })
		];
		this.#offPress = () => {
			for (const stop of off) stop();
		};
	}

	#endPress() {
		this.#offPress?.();
		this.#offPress = null;
		this.#pressStart = null;
	}

	/**
	 * Document listeners of an open list: a press outside the trigger and the layer closes it, and a
	 * press inside is remembered until it ends. Its cleanup, run whatever closes the list, resets
	 * what the list kept while open.
	 */
	listen() {
		const off = [
			on(
				document,
				'pointerdown',
				(event) => {
					const target = event.target;
					if (!(target instanceof Node) || this.triggerNode?.contains(target)) return;
					if (this.layer.contains(target)) {
						this.#pressFrom(target instanceof Element ? target : null);
						return;
					}
					this.hide();
					// A press on the backdrop of the dialog the list is in closes only the list.
					if (target instanceof HTMLDialogElement && target.contains(this.contentNode)) {
						swallowClick();
					}
				},
				{ capture: true }
			)
		];
		return () => {
			for (const stop of off) stop();
			this.#endPress();
			this.#typeahead.clear();
			this.highlighted = null;
			this.#anchor = null;
		};
	}
}

const [getSelectContext, setSelectContext] = createContext<SelectState>();

export { setSelectContext as setSelect };

export function getSelect(component: string): SelectState {
	try {
		return getSelectContext();
	} catch {
		throw new Error(`${component} must be inside Select.Root`);
	}
}

/** The label of a `Select.Group`. */
export class SelectGroupState {
	labelId: string | undefined = $state();
}

const [getGroupContext, setGroupContext, hasGroupContext] = createContext<SelectGroupState>();

export { setGroupContext as setSelectGroup };

export function getSelectGroup(): SelectGroupState | undefined {
	return hasGroupContext() ? getGroupContext() : undefined;
}
