<!--
@component
Groups related content under an optional heading. Its parts are `Card.Header`, `Card.Section` and
`Card.Footer`, as direct children, and it takes its width from its container. `surface` draws the
group on a raised surface; `flat` draws it as a heading and space, for the sections of a page.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findTableVariant, setTableVariant } from '../table/table.svelte.js';
	import type { CardVariant } from './types.js';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/**
		 * `surface` draws the raised card, and makes a `Table` in it plain. `flat` draws no surface,
		 * its parts 24px apart, and leaves a `Table` to the surface around it.
		 */
		variant?: CardVariant;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		variant = 'surface',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const outer = findTableVariant();
	setTableVariant(() => (variant === 'surface' ? 'plain' : outer()));
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-card', className]}
	data-slot="card"
	data-variant={variant}
>
	{@render children?.()}
</div>
