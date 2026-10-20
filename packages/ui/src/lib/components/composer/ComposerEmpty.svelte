<!--
@component
Shown in the picker while it has no option, such as when nothing matches the query. Its text goes
to the composer's status region once, when the options run out.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getComposer } from './composer.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const composer = getComposer('Composer.Empty');
</script>

{#if composer.items.size === 0}
	<div
		bind:this={ref}
		{...rest}
		{@attach composer.attachEmpty}
		class={['palta-composer-empty', className]}
		data-slot="composer-empty"
	>
		{@render children?.()}
	</div>
{/if}
