<!--
@component
Items that belong together, with `role="group"`. A `Select.Label` inside names it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { SelectGroupState, setSelectGroup } from './select.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const group = setSelectGroup(new SelectGroupState());
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={group.labelId}
	class={className}
	data-slot="select-group"
>
	{@render children?.()}
</div>
