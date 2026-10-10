<!--
@component
A line between groups of items, hidden from assistive technology, which a listbox allows only
options and groups in. The keys skip it.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'children'> {
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let { class: className, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	aria-hidden="true"
	class={['palta-list-separator', className]}
	data-slot="select-separator"
></div>
