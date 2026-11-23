<!--
A gallery page in the gallery's layout, as the gallery serves it.
-->
<script lang="ts" module>
	export interface GalleryPageProps {
		data: { now: number };
		params: Record<string, never>;
	}
</script>

<script lang="ts">
	import type { Component } from 'svelte';
	import Layout from './+layout.svelte';

	let { page: Page }: { page: Component<GalleryPageProps> } = $props();
</script>

<Layout data={{}} params={{}}>
	<Page data={{ now: Date.now() }} params={{}} />
</Layout>
