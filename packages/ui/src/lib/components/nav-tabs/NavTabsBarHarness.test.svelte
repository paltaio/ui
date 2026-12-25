<!--
A NavTabs bar in a box of `width` on the surface, after a Start field. `safeBottom` sets
`--palta-nav-tabs-safe-bottom` on the box.
-->
<script lang="ts">
	import NavTabs from './NavTabs.svelte';
	import type { NavTabsBarItem } from './types.js';

	let {
		theme,
		dir = 'ltr',
		width = '360px',
		items,
		current,
		safeBottom
	}: {
		theme?: string;
		dir?: 'ltr' | 'rtl';
		width?: string;
		items: readonly NavTabsBarItem[];
		current?: string;
		safeBottom?: string;
	} = $props();
</script>

<input aria-label="Start" style="display: block; box-sizing: border-box; block-size: 24px" />

<div
	data-theme={theme}
	{dir}
	style="padding-block: 8px; background-color: var(--palta-color-surface-base)"
	style:inline-size={width}
	style:--palta-nav-tabs-safe-bottom={safeBottom}
>
	<NavTabs variant="bar" {items} {current} label="Main" data-testid="root" />
</div>
