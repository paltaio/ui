<!--
@component
A heading for the items after it. Inside a `Select.Group` it names the group. The keys skip it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getSelectGroup } from './select.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const uid = $props.id();
	const id = `palta-select-label-${uid}`;
	const group = getSelectGroup();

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
	data-slot="select-label"
>
	{@render children?.()}
</div>
