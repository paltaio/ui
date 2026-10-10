<!--
@component
Names the table. Renders a `<caption>`, the first child of `Table.Root`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<caption
	bind:this={ref}
	{...rest}
	class={['palta-table-caption', className]}
	data-slot="table-caption"
>
	{@render children?.()}
</caption>
