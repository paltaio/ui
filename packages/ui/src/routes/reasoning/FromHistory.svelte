<script lang="ts">
	import { Prose, Reasoning } from '#lib';

	const blocks = [
		{ duration: 300, text: 'The column name is region, as in the issue.' },
		{
			duration: 12_400,
			text: 'The orders table has 40 million rows, so the backfill runs in batches of 10,000.'
		},
		{
			duration: 64_000,
			text: 'Postgres adds a nullable column with no default as a catalog change, so the schema change ships first.'
		},
		{ duration: undefined, text: 'NOT NULL goes on as NOT VALID, then a second step validates it.' }
	];
</script>

<div class="blocks">
	{#each blocks as block, index (index)}
		<Reasoning.Root duration={block.duration}>
			<Reasoning.Trigger />
			<Reasoning.Content>
				<Prose size="small"><p>{block.text}</p></Prose>
			</Reasoning.Content>
		</Reasoning.Root>
	{/each}
</div>
