<!--
The Sidebar harness inside an app focus scope "App", with `onAppKey` passed through.
-->
<script lang="ts">
	import Region from '../../keys/Region.test.svelte';
	import SidebarHarness from './SidebarHarness.test.svelte';

	let { onAppKey }: { onAppKey?: (name: string) => void } = $props();
</script>

<Region label="App" scope={{}}>
	<SidebarHarness {onAppKey} />
</Region>
