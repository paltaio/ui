<!--
@component
The top of a page or a view: the start, the trail and the actions on the first line, the title
with its status on that line (`inline`) or under it (`stacked`), then a description. The title is
an `h1` unless `heading` sets another level. A `Breadcrumb` in `context` ends at its parent. Under
32rem of width the title wraps in full, under the first line when there is a trail.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import PageHeaderTrail from './PageHeaderTrail.svelte';
	import type { PageHeaderVariant } from './types.js';
	import './page-header.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'title'> {
		/** The page's name. */
		title: string | Snippet;
		/** The title's heading level. */
		heading?: 1 | 2 | 3 | 4 | 5 | 6;
		/** `stacked` puts the title under the trail's line, `inline` on it after the trail. */
		variant?: PageHeaderVariant;
		/** First on the first line: a `Sidebar.Trigger`, a back button or an icon. */
		start?: Snippet;
		/** On the first line: a `Breadcrumb` of two or more items, or a back link. */
		context?: Snippet;
		/** After the title: a `StatusBadge`. */
		status?: Snippet;
		/** At the end of the first line, primary action last. */
		actions?: Snippet;
		/** Under the title: a line of text, or a `Breadcrumb`. */
		description?: string | Snippet;
		/** Sticks to the top of its scroller, with a fill. */
		sticky?: boolean;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		title,
		heading = 1,
		variant = 'stacked',
		start,
		context,
		status,
		actions,
		description,
		sticky = false,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-page-header', className]}
	data-slot="page-header"
	data-variant={variant}
	data-context={context ? '' : undefined}
	data-sticky={sticky ? '' : undefined}
>
	<div class="palta-page-header-content" data-slot="page-header-content">
		{#if start}
			<div class="palta-page-header-start" data-slot="page-header-start">
				{@render start()}
			</div>
		{/if}
		{#if context}
			<div class="palta-page-header-context" data-slot="page-header-context">
				<PageHeaderTrail>{@render context()}</PageHeaderTrail>
			</div>
		{/if}
		<div class="palta-page-header-title-group" data-slot="page-header-title-group">
			<svelte:element
				this={`h${heading}`}
				class="palta-page-header-title"
				data-slot="page-header-title"
			>
				{#if typeof title === 'string'}{title}{:else}{@render title()}{/if}
			</svelte:element>
			{#if status}
				<div class="palta-page-header-status" data-slot="page-header-status">
					{@render status()}
				</div>
			{/if}
		</div>
		{#if actions}
			<div class="palta-page-header-actions" data-slot="page-header-actions">
				{@render actions()}
			</div>
		{/if}
		{#if description}
			<div class="palta-page-header-description" data-slot="page-header-description">
				{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}
			</div>
		{/if}
	</div>
</div>
