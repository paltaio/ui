<!--
@component
Says that a region has nothing to show, and offers the next step. `md` centers it in a main
area; `sm` start-aligns it in a sidebar group or a panel. The title is a `<p>` unless `heading`
asks for a heading.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import type { EmptyStateSize } from './types.js';
	import './empty-state.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'title'> {
		/** Says what is empty. */
		title: string;
		/** The body text, naming the next step. */
		children?: Snippet;
		/** Shown before the title, decorative. */
		icon?: IconData;
		/** The button or buttons for the next step. */
		action?: Snippet;
		size?: EmptyStateSize;
		/** Renders the title as a heading of this level. */
		heading?: 2 | 3 | 4 | 5 | 6;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		title,
		children,
		icon,
		action,
		size = 'md',
		heading,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-empty-state', className]}
	data-slot="empty-state"
	data-size={size}
	data-icon={icon ? '' : undefined}
>
	{#if icon}
		<Icon {icon} />
	{/if}
	<svelte:element
		this={heading ? `h${heading}` : 'p'}
		class="palta-empty-state-title"
		data-slot="empty-state-title"
	>
		{title}
	</svelte:element>
	{#if children}
		<div class="palta-empty-state-description" data-slot="empty-state-description">
			{@render children()}
		</div>
	{/if}
	{#if action}
		<div class="palta-empty-state-actions" data-slot="empty-state-actions">
			{@render action()}
		</div>
	{/if}
</div>
