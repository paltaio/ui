<!--
A breadcrumb in a box of `width`, after a Start field. `style` goes on the box. With `heading`, a
heading names the trail through `aria-labelledby`. With `fit`, the trail sits in an `inline-block`
wrapper. With `well`, a second trail of the same items in the `well` variant follows the first.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Breadcrumb from './Breadcrumb.svelte';
	import type { BreadcrumbEnd, BreadcrumbItem, BreadcrumbVariant } from './types.js';

	let {
		theme,
		dir = 'ltr',
		width = '600px',
		items,
		label,
		current,
		maxItems,
		tooltips,
		variant,
		end,
		heading,
		style,
		fit = false,
		well = false
	}: {
		theme?: string;
		dir?: Direction;
		width?: string;
		items: readonly BreadcrumbItem[];
		label?: string;
		current?: 'page' | 'location';
		maxItems?: number;
		tooltips?: boolean;
		variant?: BreadcrumbVariant;
		end?: BreadcrumbEnd;
		heading?: string;
		style?: string;
		fit?: boolean;
		well?: boolean;
	} = $props();

	let ref: HTMLElement | null = $state(null);
</script>

{#snippet trail()}
	<Breadcrumb
		bind:ref
		{items}
		{label}
		{current}
		{maxItems}
		{tooltips}
		{variant}
		{end}
		aria-labelledby={heading ? 'trail-heading' : undefined}
		class="extra"
		data-testid="root"
	/>
{/snippet}

<input aria-label="Start" />

<Config {dir}>
	<div data-theme={theme} {dir} style="background-color: var(--palta-color-surface-base)">
		{#if heading}<h2 id="trail-heading">{heading}</h2>{/if}
		<div data-testid="box" {style} style:inline-size={width}>
			{#if fit}
				<div data-testid="fit" style="display: inline-block">{@render trail()}</div>
			{:else}
				{@render trail()}
			{/if}
			{#if well}
				<Breadcrumb {items} {current} {maxItems} {tooltips} variant="well" label="Well trail" />
			{/if}
		</div>
	</div>
</Config>

<input aria-label="End" />

<p data-testid="ref">{ref?.tagName ?? ''}</p>
