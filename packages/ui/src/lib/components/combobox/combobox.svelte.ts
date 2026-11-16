import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { Direction } from '../../config/context.js';
import type { Messages } from '../../config/messages.js';
import { isComposing } from '../../keys/composition.js';
import { Chips, isRemoveButton, type Chip } from '../chips/chips.svelte.js';
import { swallowClick } from '../../overlay/floating.svelte.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { fold } from '../../overlay/list.js';
import { ListCore, optionSelector, type ListStart } from '../../overlay/list-core.svelte.js';
import type { ComboboxFilter } from './types.js';

export interface ComboboxOptions {
	/** Whether the combobox holds several values. It does not change after the root starts. */
	readonly multiple: boolean;
	/** `''` while no item is selected, and always with `multiple`. */
	readonly value: string;
	/** Called when the user chooses an item with another value, or clears the field and leaves it. */
	setValue(value: string): void;
	/** The values picked, in pick order, each once. Empty without `multiple`. */
	readonly values: readonly string[];
	/** Called with `multiple` when the user picks, unpicks or removes a value. */
	setValues(values: string[]): void;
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
	readonly messages: Messages;
}

/** Shows an item when its label or one of its keywords contains the text in the field, all folded. */
const contains: ComboboxFilter = (item, inputValue) => {
	const text = fold(inputValue);
	return (
		fold(item.label).includes(text) || item.keywords.some((keyword) => fold(keyword).includes(text))
	);
};

/**
 * One combobox. Focus stays in the field while the list is open: the highlighted option is its
 * `aria-activedescendant`, and the field handles every key.
 */
export class ComboboxState {
	readonly inputId: string;
	readonly contentId: string;
	/** The id of the element that holds the labels of the chips. */
	readonly valuesTextId: string;
	/** Whether the combobox holds several values, shown as chips in the field. */
	readonly multiple: boolean;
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
	/** The highlight of the open list, which the keys and the pointer move. */
	readonly list: ListCore;
	/** The chips of the values with `multiple`, each with the label of its value. */
	readonly chips: Chips;
	/** The label of each value whose item has mounted, kept after the list closes. */
	readonly labels = new SvelteMap<string, string>();
	/** The items the filter shows, while they are in the DOM. */
	readonly shown = new SvelteSet<HTMLElement>();
	/** The size of the field, which the list text takes. `Combobox.Input` sets it. */
	inputSize: () => 'sm' | 'md' = $state(() => 'md');
	/** The text of the `Combobox.Empty` that shows, trimmed, or `null` while none does. */
	emptyText: string | null = $state(null);
	#emptyNode: HTMLElement | null = null;
	/**
	 * The announcement of the last pick or removal, a new object for each, until the user types or
	 * the `Combobox.Empty` text is announced.
	 */
	message: { readonly text: string } | null = $state.raw(null);

	/** Whether the user has typed since the field last showed the label of the value. */
	#typed = $state(false);
	/** The label the combobox last put in the field. */
	#settled = $state('');
	/**
	 * Set while the last press started on the anchor, so its click toggles the list: removes the
	 * listener that clears it at the next press.
	 */
	#offPress: (() => void) | null = null;
	/** The labels from `items`. */
	readonly #itemLabels: Map<string, string>;
	/**
	 * The option the last click picked with `multiple`, and where that click was, until the pointer
	 * moves, the wheel turns over the list, a key goes to the field, or the list closes.
	 */
	#clicked: { option: HTMLElement; x: number; y: number } | null = null;
	/** The chips of the values, in value order. */
	readonly #chipItems: readonly Chip[];

	/** Call it during component init. */
	constructor(id: string, options: ComboboxOptions) {
		this.inputId = `${id}-input`;
		this.contentId = `${id}-content`;
		this.valuesTextId = `${id}-values`;
		this.multiple = options.multiple;
		this.#options = options;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- rebuilt when items change, never mutated
		this.#itemLabels = $derived(new Map(options.items?.map((item) => [item.value, item.label])));
		this.layer = new Layer(getLayer(), () => this.open);
		this.list = new ListCore({
			options: () => this.#enabled(),
			selected: () => {
				const value = this.value;
				if (!value) return undefined;
				return this.#enabled().find((option) => option.dataset.value === value);
			},
			active: () => this.open,
			enabled: (option) => this.#isEnabled(option),
			choose: (option, event) => this.choose(option, event)
		});
		this.#chipItems = $derived(
			this.values.map((value) => ({
				key: value,
				label: this.labelOf(value) || value
			}))
		);
		this.chips = new Chips({
			items: () => this.#chipItems,
			dir: () => this.dir,
			box: () => this.anchorNode,
			field: () => this.inputNode,
			remove: (value) => this.#toggle(value)
		});
		// The field starts with the label of the value, or with the text given while there is none.
		if (options.value) this.#settle(false);
	}

	get value() {
		return this.#options.value;
	}

	get values() {
		return this.#options.values;
	}

	/** Whether the item of the value shows as selected. */
	selects(value: string) {
		return this.multiple ? this.values.includes(value) : this.value === value;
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
	shows(value: string, label: string, keywords: readonly string[]) {
		const filter = this.#options.filter;
		if (filter === false) return true;
		return (filter ?? contains)({ value, label, keywords }, this.query);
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

	show(start: ListStart = 'first') {
		if (this.disabled) return;
		this.list.start(start);
		this.#options.setOpen(true);
	}

	hide() {
		this.#clicked = null;
		this.#options.setOpen(false);
	}

	choose(option: HTMLElement, event?: Event) {
		const value = option.dataset.value;
		if (!this.#isEnabled(option) || value === undefined) return;
		if (this.multiple) {
			if (event instanceof MouseEvent && event.type === 'click') {
				// A pick that wraps the chips moves the list under a pointer that stays put. A click at
				// the same point on another option landed there because the list moved, not the pointer.
				const last = this.#clicked;
				// The second click of a double click leaves the option as the first one left it.
				if (event.detail > 1) return;
				if (
					last &&
					last.option !== option &&
					last.x === event.clientX &&
					last.y === event.clientY
				) {
					return;
				}
				this.#clicked = { option, x: event.clientX, y: event.clientY };
			} else {
				this.#clicked = null;
			}
			// The picked option stays highlighted while the cleared text shows every item again.
			this.list.highlight(option);
			// The typed text fades where it showed as the chip arrives or leaves.
			this.chips.handover(this.#options.inputValue);
			this.#toggle(value);
			this.#clear();
			return;
		}
		if (value !== this.value) this.#options.setValue(value);
		this.hide();
		this.#settle();
	}

	/** Picks the value, or unpicks it when it is picked, and announces which. */
	#toggle(value: string) {
		const values = this.values;
		const picked = values.includes(value);
		this.#options.setValues(
			picked ? values.filter((other) => other !== value) : [...values, value]
		);
		const { tagRemoved, tagsAdded } = this.#options.messages;
		const label = this.labelOf(value) || value;
		this.message = {
			text: picked
				? tagRemoved.replace('{tag}', () => label)
				: tagsAdded.replace('{tags}', () => label)
		};
	}

	/** Empties the text in the field for the user. */
	#clear() {
		this.#typed = false;
		if (this.#options.inputValue !== '') this.#options.setInputValue('');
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
	 * when the field was left empty. With `multiple` it empties the text and leaves the value.
	 */
	#leave() {
		this.hide();
		if (this.multiple) {
			this.#clear();
			return;
		}
		if (this.#edited && this.#options.inputValue === '' && this.value !== '') {
			this.#options.setValue('');
		}
		this.#settle();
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
		this.#clicked = null;
		this.message = null;
		this.#typed = true;
		this.list.start('typed');
		this.#options.setInputValue(text);
		if (!this.open) this.show('typed');
	}

	#keydown(event: KeyboardEvent) {
		// A key may move the highlight and scroll the list, so the next click is the user's.
		this.#clicked = null;
		if (event.defaultPrevented || this.disabled || isComposing(event)) return;
		const { key } = event;

		if (key === 'Escape') {
			if (this.open) this.hide();
			else if (this.multiple && this.#options.inputValue !== '') this.#clear();
			else if (!this.multiple && this.#edited) this.#settle();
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

		if ((key === 'ArrowDown' || key === 'ArrowUp') && !this.open) {
			// Prevented, so the caret stays where it is.
			event.preventDefault();
			this.show(event.altKey ? 'none' : key === 'ArrowDown' ? 'first' : 'last');
			return;
		}

		if (this.multiple && this.#options.inputValue === '' && this.chips.fieldKeydown(event)) return;

		// A held Enter acts once: each repeat would toggle the option again.
		if (this.multiple && this.open && key === 'Enter' && event.repeat) {
			event.preventDefault();
			return;
		}

		this.list.keydown(event);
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
				// A click on a remove button removes its chip and leaves the list as it is.
				if (isRemoveButton(event.target)) {
					this.#unpress();
					return;
				}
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
		// Once the pointer moves or the wheel scrolls the list under it, a click at that point is the
		// user's. A scroll the list makes itself, to keep an option in view, changes nothing.
		const forget = () => (this.#clicked = null);
		const off = [
			this.layer.attach(node),
			this.list.attach(node),
			// A pointer event at the same point, which some engines send with no movement, keeps it.
			on(node, 'pointermove', (event) => {
				const last = this.#clicked;
				if (last && (event.clientX !== last.x || event.clientY !== last.y)) forget();
			}),
			on(node, 'wheel', forget, { passive: true })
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
			this.list.reset();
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
