<!--
A page header at the top of a 400px scroller, over 2000px of content. `surface`, when given, sets
`--palta-page-header-surface` on the scroller.
-->
<script lang="ts">
	import PageHeader from './PageHeader.svelte';

	let {
		sticky = false,
		divider = false,
		surface
	}: { sticky?: boolean; divider?: boolean; surface?: string } = $props();
</script>

<div
	data-testid="scroller"
	style="inline-size: 600px; block-size: 400px; overflow: auto"
	style:--palta-page-header-surface={surface}
>
	<PageHeader title="Servers" {sticky} {divider} data-testid="header" />
	<div style="block-size: 2000px"></div>
</div>
