<!--
@component
A row. Renders a `<tr>`. In `Table.Body` it fills on hover, and while `selected` it takes the
selected fill with a lit top and a ring.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'class' | 'aria-selected'> {
		/** Sets `aria-selected`. Leave it unset on rows that cannot be selected. */
		selected?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableRowElement | null;
	}

	let { selected, class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<tr
	bind:this={ref}
	{...rest}
	class={['palta-table-row', className]}
	data-slot="table-row"
	aria-selected={selected}
>
	{@render children?.()}
</tr>
