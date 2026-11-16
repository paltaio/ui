<!--
A NavTabs row in a box of `width` on the surface, between a Start and an End field. `inset` sets
`--palta-nav-tabs-inset` on the box. The default width fits the 414px test page, so a screenshot
of the row holds only the row. A click on a link in the row is prevented, so the test page stays
where it is.
-->
<script lang="ts">
	import NavTabs from './NavTabs.svelte';
	import type { NavTabsItem } from './types.js';

	let {
		theme,
		width = '360px',
		items,
		current,
		label = 'Sections',
		inset
	}: {
		theme?: string;
		width?: string;
		items: readonly NavTabsItem[];
		current?: string;
		label?: string;
		inset?: string;
	} = $props();

	let ref: HTMLElement | null = $state(null);
</script>

<input aria-label="Start" style="display: block; box-sizing: border-box; block-size: 24px" />

<div
	data-theme={theme}
	style="padding-block: 8px; background-color: var(--palta-color-surface-base)"
	style:inline-size={width}
	style:--palta-nav-tabs-inset={inset}
>
	<NavTabs
		bind:ref
		{items}
		{current}
		{label}
		class="extra"
		data-testid="root"
		onclick={(event) => event.preventDefault()}
	/>
</div>

<input aria-label="End" />

<p data-testid="ref">{ref?.tagName ?? ''}</p>
