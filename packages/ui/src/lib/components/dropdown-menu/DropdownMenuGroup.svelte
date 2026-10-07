<!--
@component
Items that belong together, with `role="group"`. A `DropdownMenu.Label` inside names it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { MenuGroupState, setMenuGroup } from './dropdown-menu.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const group = setMenuGroup(new MenuGroupState());
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={group.labelId}
	class={className}
	data-slot="dropdown-menu-group"
>
	{@render children?.()}
</div>
