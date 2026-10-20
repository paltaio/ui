<!--
@component
A heading for the options after it. Inside a `Composer.Group` it names the group. The keys skip it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getGroup } from './group.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const uid = $props.id();
	const id = `palta-composer-group-label-${uid}`;
	const group = getGroup();

	function name() {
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
	{@attach name}
	{id}
	class={['palta-list-label', className]}
	data-slot="composer-group-label"
>
	{@render children?.()}
</div>
