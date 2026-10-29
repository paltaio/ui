<!--
@component
Holds the value and the open state of one select and connects its `Select.Trigger`,
`Select.Content`, and `Select.Item`s. Renders no element.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { getConfig, type Direction } from '../../config/context.js';
	import { SelectState, setSelect } from './select.svelte.js';
	import './select.css';

	interface Props {
		/** Bindable. The `value` of the selected item, or `''` or `undefined` while none is. */
		value?: string;
		/** Called when the user chooses an item with another value. */
		onValueChange?: (value: string) => void;
		/** Bindable. */
		open?: boolean;
		/**
		 * Called when the trigger, an item, a key, or a press outside opens or closes the list, and
		 * when `disabled` closes it.
		 */
		onOpenChange?: (open: boolean) => void;
		/** Submits the value with the form under this name. A form reset puts back the first value. */
		name?: string;
		/** Blocks the form submit while no item is selected. */
		required?: boolean;
		/** Disables the trigger, which then never opens the list. */
		disabled?: boolean;
		/** Defaults to the `Config` direction. */
		dir?: Direction;
		/**
		 * The label of each value. The trigger shows the label of the value from them before the list
		 * first opens, and in server-rendered markup. Without them it shows the value until the item
		 * of the value has mounted.
		 */
		items?: readonly { value: string; label: string }[];
		children?: Snippet;
	}

	let {
		value = $bindable(),
		onValueChange,
		open = $bindable(false),
		onOpenChange,
		name,
		required = false,
		disabled = false,
		dir,
		items,
		children
	}: Props = $props();

	const initial = untrack(() => value);
	const uid = $props.id();
	const config = getConfig();
	const select = new SelectState(`palta-select-${uid}`, {
		get value() {
			return value;
		},
		setValue(next) {
			value = next;
			onValueChange?.(next);
		},
		initial,
		reset() {
			value = initial;
		},
		// A disabled select has no open list, whatever `open` says.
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
		}
	});
	setSelect(select);

	$effect(() => {
		if (select.open) return select.listen();
	});

	// `open` belongs to the parent when bound, so a disabled select sets it back rather than
	// deriving it.
	$effect(() => {
		if (disabled && open) select.hide();
	});
</script>

{@render children?.()}
