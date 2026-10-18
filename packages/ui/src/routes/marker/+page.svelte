<script lang="ts">
	import { Config, Marker } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import Notes from './Notes.svelte';
	import Transcript from './Transcript.svelte';
</script>

<ComponentPage name="Marker">
	<div class="examples">
		<Example title="Notes" align="start">
			<Notes />
		</Example>

		<Example title="Dividers" align="start">
			<div class="column">
				<Marker variant="divider" level={3}>Yesterday</Marker>
				<Marker variant="divider" level={3}>Today</Marker>
				<Marker variant="divider">
					Earlier in this session, before the model was switched and the context was compacted
				</Marker>
			</div>
		</Example>

		<Example title="In a transcript" align="start">
			<Transcript />
		</Example>

		<Example title="Right to left" align="start">
			<Config dir="rtl">
				<div class="rtl" dir="rtl">
					<Notes />
				</div>
			</Config>
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.examples :global(.column) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		inline-size: min(100%, 26rem);
	}

	.examples :global(.thread) {
		gap: var(--palta-space-3);
	}

	.rtl {
		display: contents;
	}
</style>
