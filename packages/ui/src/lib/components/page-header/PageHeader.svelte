<!--
@component
The top of a page or a view: an optional trail above, then a row with the title, its status and
the actions, then a description. The title is an `h1` unless `heading` sets another level. Under
30rem of width the title wraps and the actions take a row of their own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './page-header.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'title'> {
		/** The page's name. */
		title: string | Snippet;
		/** The title's heading level. */
		heading?: 1 | 2 | 3 | 4 | 5 | 6;
		/** Above the title row: a `Breadcrumb` or a back link. */
		context?: Snippet;
		/** Before the title: a `Sidebar.Trigger`, a back button or an icon. */
		start?: Snippet;
		/** After the title: a `StatusBadge`. */
		status?: Snippet;
		/** At the end of the title row, primary action last. */
		actions?: Snippet;
		/** Under the title row: a line of text, or a `Breadcrumb`. */
		description?: string | Snippet;
		/** Sticks to the top of its scroller, filled and with a line under it. */
		sticky?: boolean;
		/** Draws the line under the header at rest. */
		divider?: boolean;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		title,
		heading = 1,
		context,
		start,
		status,
		actions,
		description,
		sticky = false,
		divider = false,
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
	data-sticky={sticky ? '' : undefined}
	data-divider={divider ? '' : undefined}
>
	<div class="palta-page-header-content" data-slot="page-header-content">
		{#if context}
			<div class="palta-page-header-context" data-slot="page-header-context">
				{@render context()}
			</div>
		{/if}
		<div class="palta-page-header-row" data-slot="page-header-row">
			{#if start}
				<div class="palta-page-header-start" data-slot="page-header-start">
					{@render start()}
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
		</div>
		{#if description}
			<div class="palta-page-header-description" data-slot="page-header-description">
				{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}
			</div>
		{/if}
	</div>
</div>
