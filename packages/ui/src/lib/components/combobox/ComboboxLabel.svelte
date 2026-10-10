<!--
@component
A heading for the items after it. Inside a `Combobox.Group` it names the group. The keys skip it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getComboboxGroup } from './combobox.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const uid = $props.id();
	const id = `palta-combobox-label-${uid}`;
	const group = getComboboxGroup();

	function label() {
		if (!group) return;
		group.labelId = id;
		return () => {
			if (group.labelId === id) group.labelId = undefined;
		};
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach label}
	{id}
	class={['palta-list-label', className]}
	data-slot="combobox-label"
>
	{@render children?.()}
</div>
