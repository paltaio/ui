<!--
@component
A heading for the items after it. Inside a `DropdownMenu.Group` or `DropdownMenu.RadioGroup` it
names the group. Focus skips it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getMenuGroup } from './dropdown-menu.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const uid = $props.id();
	const id = `palta-dropdown-menu-label-${uid}`;
	const group = getMenuGroup();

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
	class={['palta-dropdown-menu-label', className]}
	data-slot="dropdown-menu-label"
>
	{@render children?.()}
</div>
