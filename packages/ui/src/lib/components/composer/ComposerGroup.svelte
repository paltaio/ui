<!--
@component
Options that belong together, with `role="group"`. A `Composer.GroupLabel` inside names it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { GroupState, setGroup } from './group.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const group = setGroup(new GroupState());
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={group.labelId}
	class={className}
	data-slot="composer-group"
>
	{@render children?.()}
</div>
