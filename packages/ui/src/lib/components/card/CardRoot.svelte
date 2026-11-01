<!--
@component
A raised surface on the page that groups related content. Its parts are `Card.Header`,
`Card.Section` and `Card.Footer`, as direct children, and it takes its width from its container.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setTableVariant } from '../table/table.svelte.js';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	setTableVariant('plain');
</script>

<div bind:this={ref} {...rest} class={['palta-card', className]} data-slot="card">
	{@render children?.()}
</div>
