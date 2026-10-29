<!--
@component
A line between groups of items, hidden from assistive technology, which a listbox allows only
options and groups in. Hidden while the text in the field filters the list. The keys skip it.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getCombobox } from './combobox.svelte.js';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'role' | 'children' | 'hidden'
	> {
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let { class: className, ref = $bindable(null), ...rest }: Props = $props();

	const combobox = getCombobox('Combobox.Separator');
</script>

<div
	bind:this={ref}
	{...rest}
	aria-hidden="true"
	hidden={combobox.filtering}
	class={['palta-list-separator', className]}
	data-slot="combobox-separator"
></div>
