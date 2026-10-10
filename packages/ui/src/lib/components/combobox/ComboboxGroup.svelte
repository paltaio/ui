<!--
@component
Items that belong together, with `role="group"`. A `Combobox.Label` inside names it. Hidden while
the filter leaves out all its items.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { ComboboxGroupState, setComboboxGroup } from './combobox.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'hidden'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const group = setComboboxGroup(new ComboboxGroupState());
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={group.labelId}
	hidden={group.shown.size === 0}
	class={className}
	data-slot="combobox-group"
>
	{@render children?.()}
</div>
