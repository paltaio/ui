<script lang="ts">
	import ScrollArea from './ScrollArea.svelte';
</script>

<div style="inline-size: calc(var(--palta-space-12) * 5)">
	<ScrollArea fade data-testid="area" style="block-size: calc(var(--palta-space-12) * 4)">
		{#each { length: 20 }, index (index)}
			<p>Snapshot {index + 1}</p>
		{/each}
		<ScrollArea fade data-testid="inner">
			<p>Retention keeps 30 days.</p>
		</ScrollArea>
		{#each { length: 20 }, index (index)}
			<p>Backup {index + 1}</p>
		{/each}
	</ScrollArea>
</div>
