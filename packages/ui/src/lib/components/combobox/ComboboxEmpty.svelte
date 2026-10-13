<!--
@component
Shown in the list while it shows no item, such as when nothing matches the text typed. Its text is
announced once typing pauses.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getCombobox } from './combobox.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const combobox = getCombobox('Combobox.Empty');
</script>

{#if combobox.shown.size === 0}
	<div
		bind:this={ref}
		{...rest}
		class={['palta-combobox-empty', className]}
		data-slot="combobox-empty"
		{@attach combobox.attachEmpty}
	>
		{@render children?.()}
	</div>
{/if}
