<script lang="ts">
	import { Prose, Reasoning } from '#lib';
	import Text from './Text.svelte';
	import { thought } from './text.svelte.js';
</script>

<div class="blocks">
	<Reasoning.Root duration={8_200}>
		<Reasoning.Trigger>Planned the migration in three steps</Reasoning.Trigger>
		<Reasoning.Content>
			<Prose size="small"><Text paragraphs={thought} /></Prose>
		</Reasoning.Content>
	</Reasoning.Root>
</div>
