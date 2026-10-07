<!--
@component
A line between groups of items, with `role="separator"`. Focus skips it.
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
	role="separator"
	class={['palta-dropdown-menu-separator', className]}
	data-slot="dropdown-menu-separator"
></div>
