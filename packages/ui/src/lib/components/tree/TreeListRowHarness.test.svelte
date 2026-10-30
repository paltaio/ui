<!--
A tree whose rows hold a `ListRowContent` with a meta: Build is selected, Deploy is disabled.
-->
<script lang="ts">
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import * as Tree from './index.js';
</script>

<div data-rm="" style:inline-size="calc(var(--palta-space-12) * 6)">
	<Tree.Root label="Runs" selected="build">
		<Tree.Item value="build" label="Build">
			{#snippet row()}
				<ListRowContent title="Build" meta="2m ago" />
			{/snippet}
		</Tree.Item>
		<Tree.Item value="deploy" label="Deploy" disabled>
			{#snippet row()}
				<ListRowContent title="Deploy" meta="1h ago" />
			{/snippet}
		</Tree.Item>
	</Tree.Root>
</div>
