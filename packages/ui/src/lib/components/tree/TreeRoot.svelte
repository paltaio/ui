<!--
@component
A tree of `Tree.Item`s the user moves through with the keyboard and picks one row from. Holds the
selected row and the open rows. Renders a `<div>` with `role="tree"`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setTree, TreeState } from './tree.svelte.js';
	import type { TreeDensity } from './types.js';
	import './tree.css';

	/** A tree needs a name: a label, or the id of an element that names it. */
	type Name =
		| { label: string; 'aria-labelledby'?: undefined }
		| { label?: undefined; 'aria-labelledby': string };

	type Props = Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-multiselectable'
	> &
		Name & {
			/** Bindable. The `value` of the selected row. */
			selected?: string;
			/** Called when a click or a key selects another row. */
			onSelectedChange?: (value: string) => void;
			/** Bindable. The `value`s of the open rows. */
			expanded?: string[];
			/** Called when a click or a key opens or closes rows, with every open value. */
			onExpandedChange?: (expanded: string[]) => void;
			density?: TreeDensity;
			/** Draws a faint line down from each open parent along its children. */
			guides?: boolean;
			class?: ClassValue;
			children?: Snippet;
			ref?: HTMLDivElement | null;
		};

	let {
		selected = $bindable(),
		onSelectedChange,
		expanded = $bindable([]),
		onExpandedChange,
		density = 'comfortable',
		guides = false,
		label,
		'aria-labelledby': labelledBy,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const tree = new TreeState({
		get selected() {
			return selected;
		},
		setSelected(value) {
			selected = value;
			onSelectedChange?.(value);
		},
		get expanded() {
			return expanded;
		},
		setExpanded(value) {
			expanded = value;
			onExpandedChange?.(value);
		}
	});
	setTree(tree);
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach tree.attach}
	role="tree"
	aria-label={label}
	aria-labelledby={labelledBy}
	class={['palta-tree', className]}
	data-slot="tree"
	data-compact={density === 'compact' ? '' : undefined}
	data-guides={guides ? '' : undefined}
>
	{@render children?.()}
</div>
