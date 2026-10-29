import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { Direction } from '../../config/context.js';
import { isComposing } from '../../keys/composition.js';
import { swallowClick } from '../../overlay/floating.svelte.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { fold, isTouch, reveal } from '../../overlay/list.js';
import type { ComboboxFilter } from './types.js';

export interface ComboboxOptions {
	/** `''` while no item is selected. */
	readonly value: string;
	/** Called when the user chooses an item with another value, or clears the field and leaves it. */
	setValue(value: string): void;
	/** The text in the field. Setting it does not call `onInputValueChange`. */
	inputValue: string;
	/** Sets the text in the field for the user, calling `onInputValueChange`. */
	setInputValue(text: string): void;
	/** The value the combobox started with. */
	readonly initial: string;
	/** Puts back the value the combobox started with, as `form.reset()` does. */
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
	/** `undefined` for the default filter, `false` to show every item. */
	readonly filter: ComboboxFilter | false | undefined;
}

/**
 * Where the highlight goes when the list opens, and again each time the shown options change until
 * a key or the pointer moves it: `first` and `last` to the option of the value, else to that end;
 * `selected` only to the option of the value; `none` nowhere; `typed` to the first option.
 */
type Start = 'first' | 'last' | 'selected' | 'none' | 'typed';

const optionSelector = '[role="option"]';

/** Shows an item when its label contains the text in the field, both folded. */
const contains: ComboboxFilter = (item, inputValue) => fold(item.label).includes(fold(inputValue));

/**
 * One combobox. Focus stays in the field while the list is open: the highlighted option is its
 * `aria-activedescendant`, and the field handles every key.
 */
export class ComboboxState {
	readonly inputId: string;
	readonly contentId: string;
	readonly #options: ComboboxOptions;
	/** The open list and every layer open from inside it. */
	readonly layer: Layer;

	inputNode: HTMLInputElement | null = $state(null);
	/**
	 * The element the list is placed against and a press on toggles it: the box of the field with
	 * its chevron, or the input of a `child` snippet.
	 */
	anchorNode: HTMLElement | null = $state(null);
	contentNode: HTMLElement | null = $state(null);
	/** The option the keyboard acts on, in the open list. */
	highlighted: HTMLElement | null = $state(null);
	/** The label of each value whose item has mounted, kept after the list closes. */
	readonly labels = new SvelteMap<string, string>();
	/** The items the filter shows, while they are in the DOM. */
	readonly shown = new SvelteSet<HTMLElement>();
	/** The size of the field, which the list text takes. `Combobox.Input` sets it. */
	inputSize: () => 'sm' | 'md' = $state(() => 'md');
	/** The text of the `Combobox.Empty` that shows, trimmed, or `null` while none does. */
	emptyText: string | null = $state(null);
	#emptyNode: HTMLElement | null = null;

	/** Whether the user has typed since the field last showed the label of the value. */
	#typed = $state(false);
	/** The label the combobox last put in the field. */
	#settled = $state('');
	/** Where the highlight goes; `null` once the user has moved it. */
	#start: Start | null = 'first';
	/**
	 * Set while the last press started on the anchor, so its click toggles the list: removes the
	 * listener that clears it at the next press.
	 */
	#offPress: (() => void) | null = null;
	/** The labels from `items`. */
	readonly #itemLabels: Map<string, string>;

	/** Call it during component init. */
	constructor(id: string, options: ComboboxOptions) {
		this.inputId = `${id}-input`;
		this.contentId = `${id}-content`;
		this.#options = options;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- rebuilt when items change, never mutated
		this.#itemLabels = $derived(new Map(options.items?.map((item) => [item.value, item.label])));
		this.layer = new Layer(getLayer(), () => this.open);
		// The field starts with the label of the value, or with the text given while there is none.
		if (options.value) this.#settle(false);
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

	/** The label of a value: from `items`, else from its item once mounted. */
	labelOf(value: string): string | undefined {
		return this.#itemLabels.get(value) ?? this.labels.get(value);
	}

	/**
	 * The label of the selected value, or the value itself until its label is known. `undefined`
	 * while there is no value.
	 */
	get label() {
		const value = this.value;
		if (!value) return undefined;
		return this.labelOf(value) ?? value;
	}

	/** The text in the field. */
	get text() {
		return this.#options.inputValue;
	}

	/** Whether the field holds text other than the label the combobox put there. */
	get #edited() {
		return this.#typed || this.#options.inputValue !== this.#settled;
	}

	/** The text the items are filtered by: the text in the field, unless it is the label. */
	get query() {
		return this.#edited ? this.#options.inputValue : '';
	}

	/** Whether the filter hides items for the text typed. */
	get filtering() {
		return this.query !== '' && this.#options.filter !== false;
	}

	/** Whether the filter shows the item. */
	shows(value: string, label: string) {
		const filter = this.#options.filter;
		if (filter === false) return true;
		return (filter ?? contains)({ value, label }, this.query);
	}

	/** Counts a shown item in the list and in its group while it is in the DOM. */
	count(node: HTMLElement, group: ComboboxGroupState | undefined) {
		this.shown.add(node);
		group?.shown.add(node);
		return () => {
			this.shown.delete(node);
			group?.shown.delete(node);
		};
	}

	show(start: Start = 'first') {
		if (this.disabled) return;
		this.#start = start;
		this.#options.setOpen(true);
	}

	hide() {
		this.#options.setOpen(false);
	}

	choose(option: HTMLElement) {
		const value = option.dataset.value;
		if (!this.#isEnabled(option) || value === undefined) return;
		if (value !== this.value) this.#options.setValue(value);
		this.hide();
		this.#settle();
	}

	/** Puts the label of the value back in the field, for the user unless `notify` is false. */
	#settle(notify = true) {
		const label = this.label ?? '';
		this.#typed = false;
		this.#settled = label;
		if (this.#options.inputValue === label) return;
		if (notify) this.#options.setInputValue(label);
		else this.#options.inputValue = label;
	}

	/**
	 * Shows the label of the value in the field after the value or its label changed, unless the
	 * user is typing. Text the parent writes stays until then. The root calls it.
	 */
	follow() {
		if ((this.label ?? '') === this.#settled || this.#typed) return;
		this.#settle(false);
	}

	/**
	 * Leaving the field closes the list and puts the label of the value back, or clears the value
	 * when the field was left empty.
	 */
	#leave() {
		this.hide();
		if (this.#edited && this.#options.inputValue === '' && this.value !== '') {
			this.#options.setValue('');
		}
		this.#settle();
	}

	/**
	 * Moves the highlight once the open list is in the DOM, and after the text typed or the shown
	 * options change. The content calls it.
	 */
	sync() {
		const options = this.#enabled();
		const start = this.#start;
		if (start === null) {
			if (this.highlighted && !options.includes(this.highlighted)) this.highlighted = null;
			return;
		}
		const selected = this.value
			? options.find((option) => option.dataset.value === this.value)
			: undefined;
		let option: HTMLElement | undefined;
		if (start === 'typed') option = options[0];
		else if (start === 'first') option = selected ?? options[0];
		else if (start === 'last') option = selected ?? options.at(-1);
		else if (start === 'selected') option = selected;
		this.highlighted = option ?? null;
		if (option && this.contentNode) reveal(this.contentNode, option);
	}

	/**
	 * Scrolls the list so the highlighted option is in its middle. The content calls it once the
	 * list has its size.
	 */
	revealHighlighted() {
		if (this.highlighted && this.contentNode) reveal(this.contentNode, this.highlighted, true);
	}

	/** Highlights an option the user moved to, which ends the highlight following the results. */
	#highlight(option: HTMLElement | undefined) {
		if (!option) return;
		this.#start = null;
		this.highlighted = option;
		if (this.contentNode) reveal(this.contentNode, option);
	}

	#enabled(): HTMLElement[] {
		const node = this.contentNode;
		if (!node) return [];
		return [...node.querySelectorAll<HTMLElement>(optionSelector)].filter((option) =>
			this.#isEnabled(option)
		);
	}

	/** Whether the option is shown by the filter and not disabled. */
	#isEnabled(option: HTMLElement) {
		return this.shown.has(option) && !option.hasAttribute('data-disabled');
	}

	#type(text: string) {
		this.#typed = true;
		this.#start = 'typed';
		this.#options.setInputValue(text);
		if (!this.open) this.show('typed');
	}

	#keydown(event: KeyboardEvent) {
		if (event.defaultPrevented || this.disabled || isComposing(event)) return;
		const { key } = event;

		if (key === 'Escape') {
			if (this.open) this.hide();
			else if (this.#edited) this.#settle();
			else return;
			// Prevented, so a dialog or popover around the combobox stays open.
			event.preventDefault();
			event.stopPropagation();
			return;
		}

		if (key === 'Tab') {
			// Not prevented: the browser moves focus on, and the blur puts the label back.
			this.hide();
			return;
		}

		if (key === 'ArrowDown' || key === 'ArrowUp') {
			// Prevented, so the caret stays where it is.
			event.preventDefault();
			if (!this.open) {
				this.show(event.altKey ? 'none' : key === 'ArrowDown' ? 'first' : 'last');
				return;
			}
			const options = this.#enabled();
			const index = this.highlighted ? options.indexOf(this.highlighted) : -1;
			let to: number;
			if (index === -1) to = key === 'ArrowDown' ? 0 : options.length - 1;
			else to = key === 'ArrowDown' ? index + 1 : index - 1;
			this.#highlight(options[Math.max(0, Math.min(options.length - 1, to))]);
			return;
		}

		if (key === 'Enter' && this.open) {
			// Prevented, so the form around the field does not submit.
			event.preventDefault();
			if (this.highlighted) this.choose(this.highlighted);
		}
	}

	/** Listeners for the text field. */
	attachInput = (node: HTMLInputElement) => {
		this.inputNode = node;
		const off = [
			on(node, 'input', () => this.#type(node.value)),
			on(node, 'keydown', (event) => this.#keydown(event)),
			// Focus that leaves the window stays on the field, and so do the typed text and the list.
			on(node, 'blur', () => {
				if (node.ownerDocument.activeElement !== node) this.#leave();
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.inputNode === node) this.inputNode = null;
		};
	};

	/**
	 * Listeners for the anchor. A press on it toggles the list on its click, which a click on a
	 * label of the field does not. A press on the box or the chevron keeps focus in the field.
	 */
	attachAnchor = (node: HTMLElement) => {
		this.anchorNode = node;
		const off = [
			on(node, 'mousedown', (event) => {
				if (event.target === this.inputNode || this.disabled) return;
				event.preventDefault();
				this.inputNode?.focus();
			}),
			on(node, 'pointerdown', (event) => {
				this.#unpress();
				if (event.button !== 0 || this.disabled) return;
				// The next press clears the flag before it reaches the anchor, also one whose click
				// lands outside it.
				this.#offPress = on(node.ownerDocument, 'pointerdown', () => (this.#offPress = null), {
					capture: true,
					once: true
				});
			}),
			on(node, 'click', (event) => {
				// The second click of a double click leaves the list as the first one left it.
				if (!this.#offPress || event.detail > 1) return;
				this.#unpress();
				if (this.open) this.hide();
				else this.show('selected');
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#unpress();
			if (this.anchorNode === node) this.anchorNode = null;
		};
	};

	#unpress() {
		this.#offPress?.();
		this.#offPress = null;
	}

	/**
	 * Keeps `emptyText` up to date while the `Combobox.Empty` is in the DOM. A consumer can swap one
	 * Empty for another, so only the newest one sets or clears it.
	 */
	attachEmpty = (node: HTMLElement) => {
		this.#emptyNode = node;
		const read = () => {
			if (this.#emptyNode === node) this.emptyText = (node.textContent ?? '').trim();
		};
		read();
		const observer = new MutationObserver(read);
		observer.observe(node, { childList: true, characterData: true, subtree: true });
		return () => {
			observer.disconnect();
			if (this.#emptyNode !== node) return;
			this.#emptyNode = null;
			this.emptyText = null;
		};
	};

	/** Listeners for the open list. Presses in it keep focus in the field. */
	attachContent = (node: HTMLElement) => {
		this.contentNode = node;
		const optionOf = (event: Event) => {
			const target = event.target instanceof Element ? event.target.closest(optionSelector) : null;
			return target instanceof HTMLElement && node.contains(target) ? target : null;
		};
		const off = [
			this.layer.attach(node),
			on(node, 'mousedown', (event) => event.preventDefault()),
			on(node, 'pointermove', (event) => {
				const option = optionOf(event);
				if (isTouch(event) || !option || !this.open || option === this.highlighted) return;
				if (this.#isEnabled(option)) this.#highlight(option);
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
	 * the field, and a reset of its form puts back the starting value.
	 */
	attachFormInput = (node: HTMLInputElement) => {
		const off = [on(node, 'focus', () => this.inputNode?.focus())];
		if (node.form) {
			off.push(
				on(node.form, 'reset', () => {
					this.#options.reset();
					this.#settle(false);
				})
			);
		}
		return () => {
			for (const stop of off) stop();
		};
	};

	/**
	 * Document listeners of an open list: a press outside the anchor and the layer closes it. Its
	 * cleanup, run whatever closes the list, resets what the list kept while open.
	 */
	listen() {
		const stop = on(
			document,
			'pointerdown',
			(event) => {
				const target = event.target;
				if (!(target instanceof Node) || this.anchorNode?.contains(target)) return;
				if (this.layer.contains(target)) return;
				this.hide();
				// A press on the backdrop of the dialog the list is in closes only the list.
				if (target instanceof HTMLDialogElement && target.contains(this.contentNode)) {
					swallowClick();
				}
			},
			{ capture: true }
		);
		return () => {
			stop();
			this.#start = 'first';
			this.highlighted = null;
		};
	}
}

const [getComboboxContext, setComboboxContext] = createContext<ComboboxState>();

export { setComboboxContext as setCombobox };

export function getCombobox(component: string): ComboboxState {
	try {
		return getComboboxContext();
	} catch {
		throw new Error(`${component} must be inside Combobox.Root`);
	}
}

/** The label of a `Combobox.Group`, and the items of it the filter shows. */
export class ComboboxGroupState {
	labelId: string | undefined = $state();
	readonly shown = new SvelteSet<HTMLElement>();
}

const [getGroupContext, setGroupContext, hasGroupContext] = createContext<ComboboxGroupState>();

export { setGroupContext as setComboboxGroup };

export function getComboboxGroup(): ComboboxGroupState | undefined {
	return hasGroupContext() ? getGroupContext() : undefined;
}
