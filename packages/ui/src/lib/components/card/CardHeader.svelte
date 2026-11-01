<!--
@component
The top of a card: a `Card.Title` and a `Card.Description` in a column, with `actions` at the
inline end. The actions go under the text when both do not fit on one line.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Small buttons or a `DropdownMenu` trigger, each named after the card. */
		actions?: Snippet;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { actions, class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div bind:this={ref} {...rest} class={['palta-card-header', className]} data-slot="card-header">
	<div class="palta-card-header-text" data-slot="card-header-text">
		{@render children?.()}
	</div>
	{#if actions}
		<div class="palta-card-header-actions" data-slot="card-header-actions">
			{@render actions()}
		</div>
	{/if}
</div>
