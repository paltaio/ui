<!--
@component
Holds the value, the text in the field, and the open state of one combobox and connects its
`Combobox.Input`, `Combobox.Content`, and `Combobox.Item`s. With `multiple` it holds several values,
which the field shows as chips. Renders a visually hidden status region that announces the text of
`Combobox.Empty`, and each pick and removal of a value with `multiple`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import { getConfig, type Direction } from '../../config/context.js';
	import { ListStatus } from '../../overlay/list-core.svelte.js';
	import { ComboboxState, setCombobox } from './combobox.svelte.js';
	import type { ComboboxFilter } from './types.js';
	import './combobox.css';

	interface SharedProps {
		/**
		 * Bindable. The text in the field. It starts as the label of the value, takes the label again
		 * when the user chooses or leaves the field or the value changes, and holds what the user
		 * types or the parent writes in between. With `multiple` it starts empty unless given, and
		 * empties after a pick, on leaving the field, and on Escape with the list closed.
		 */
		inputValue?: string;
		/**
		 * Called when the user types, and when choosing, leaving the field, or Escape resets the field
		 * to the label of the value, or to empty while there is no value. With `multiple`, when the
		 * user types, and when a pick, leaving the field, or Escape empties the text.
		 */
		onInputValueChange?: (inputValue: string) => void;
		/** Bindable. */
		open?: boolean;
		/**
		 * Called when typing, a key, the field, an item, or a press outside opens or closes the list,
		 * and when `disabled` closes it.
		 */
		onOpenChange?: (open: boolean) => void;
		/**
		 * Whether the list shows an item for the text typed. Defaults to showing the items whose
		 * label or keywords contain it, ignoring case and diacritics. `false` shows every item, for a
		 * list the consumer renders from `inputValue`, such as results from a server.
		 */
		filter?: ComboboxFilter | false;
		/** Disables the field, which then never opens the list. */
		disabled?: boolean;
		/** Defaults to the `Config` direction. */
		dir?: Direction;
		/**
		 * The label of each value. The field, or the chips with `multiple`, show the labels from them
		 * before the list first opens, and in server-rendered markup. Without them a value shows as
		 * itself until its item has mounted.
		 */
		items?: readonly { value: string; label: string }[];
		children?: Snippet;
	}

	interface SingleProps extends SharedProps {
		/** Picks one value. Read once, when the root starts. */
		multiple?: false;
		/** Bindable. The `value` of the selected item, or `''` or `undefined` while none is. */
		value?: string;
		/** Called when the user chooses an item with another value, or clears the field and leaves it. */
		onValueChange?: (value: string) => void;
		/** Submits the value with the form under this name. A form reset puts back the first value. */
		name?: string;
		/** Blocks the form submit while no item is selected. */
		required?: boolean;
	}

	interface MultipleProps extends SharedProps {
		/** Picks several values, shown as chips in the field. Read once, when the root starts. */
		multiple: true;
		/** Bindable. The values picked, in the order the user picked them. */
		value?: string[];
		/**
		 * Called with a new array when the user picks or unpicks an item, or removes a chip. Not
		 * called when the user leaves the field.
		 */
		onValueChange?: (value: string[]) => void;
		name?: never;
		required?: never;
	}

	type Props = SingleProps | MultipleProps;

	let {
		value = $bindable(),
		inputValue = $bindable(),
		onInputValueChange,
		open = $bindable(false),
		onOpenChange,
		filter,
		name,
		required = false,
		disabled = false,
		dir,
		items,
		children,
		// Kept together, so `multiple` tells which `onValueChange` it is.
		...mode
	}: Props = $props();

	const multiple = untrack(() => mode.multiple === true);
	const initial = untrack(() => (typeof value === 'string' ? value : ''));
	// The values with `multiple`, each once: the chips and every edit read this list, and it is not
	// written back until the user's next edit.
	const values = $derived(multiple && Array.isArray(value) ? [...new Set(value)] : []);

	if (DEV) {
		$effect(() => {
			if ((mode.multiple === true) !== multiple) {
				console.warn('Combobox.Root: multiple is read once, when the root starts');
			}
		});
		$effect(() => {
			if (multiple && Array.isArray(value) && values.length !== value.length) {
				console.warn('Combobox.Root: value holds a value more than once; each shows once');
			}
		});
	}

	const uid = $props.id();
	const config = getConfig();
	const combobox = new ComboboxState(`palta-combobox-${uid}`, {
		multiple,
		get value() {
			return typeof value === 'string' ? value : '';
		},
		setValue(next) {
			value = next;
			if (!mode.multiple) mode.onValueChange?.(next);
		},
		get values() {
			return values;
		},
		setValues(next) {
			value = next;
			if (mode.multiple) mode.onValueChange?.(next);
		},
		get inputValue() {
			return inputValue ?? '';
		},
		set inputValue(next) {
			inputValue = next;
		},
		setInputValue(next) {
			inputValue = next;
			onInputValueChange?.(next);
		},
		initial,
		reset() {
			value = initial;
		},
		// A disabled combobox has no open list, whatever `open` says.
		get open() {
			return open && !disabled;
		},
		setOpen(next) {
			if (open === next) return;
			open = next;
			onOpenChange?.(next);
		},
		get name() {
			return name;
		},
		get required() {
			return required;
		},
		get disabled() {
			return disabled;
		},
		get dir() {
			return dir ?? config.dir;
		},
		get rootDir() {
			return dir;
		},
		get items() {
			return items;
		},
		get filter() {
			return filter;
		},
		get messages() {
			return config.messages;
		}
	});
	setCombobox(combobox);

	$effect(() => {
		if (combobox.open) return combobox.listen();
	});

	// `open` belongs to the parent when bound, so a disabled combobox sets it back rather than
	// deriving it.
	$effect(() => {
		if (disabled && open) combobox.hide();
	});

	// `inputValue` is the text in the field. A value set from outside, or the label of the value
	// once its item mounts, comes from the parent or a child, so the field takes it by an effect.
	$effect(() => {
		void combobox.label;
		untrack(() => combobox.follow());
	});

	const status = new ListStatus(
		() => combobox.inputNode !== null && document.activeElement === combobox.inputNode,
		// The Empty text set after the delay is the newest message, and replaces a pick's.
		() => {
			combobox.message = null;
		}
	);

	// The region empties at once on any change to the text typed or to the Empty that shows, and
	// takes the Empty text once typing pauses, so a screen reader reads the result rather than every
	// keystroke.
	$effect(() => {
		void combobox.text;
		return status.say(combobox.open ? combobox.emptyText : null);
	});
</script>

{@render children?.()}
<span class="palta-combobox-status" data-slot="combobox-status" role="status">
	{#if combobox.message}
		{#key combobox.message}{combobox.message.text}{/key}
	{:else}
		{status.text}
	{/if}
</span>
