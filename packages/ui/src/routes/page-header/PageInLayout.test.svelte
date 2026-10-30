<!-- The PageHeader gallery page inside the gallery layout, in `theme`. -->
<script lang="ts">
	import Layout from '../+layout.svelte';
	import Page from './+page.svelte';

	let { theme }: { theme?: string } = $props();
</script>

<div data-theme={theme}>
	<Layout data={{}} params={{}}><Page /></Layout>
</div>
