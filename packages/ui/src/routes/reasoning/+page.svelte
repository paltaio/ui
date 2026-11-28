<script lang="ts">
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import CustomLabel from './CustomLabel.svelte';
	import FromHistory from './FromHistory.svelte';
	import Streaming from './Streaming.svelte';
	import Transcript from './Transcript.svelte';
</script>

<ComponentPage name="Reasoning" doc="reasoning">
	<div class="examples">
		<Example title="Streaming" align="start">
			<Streaming />
		</Example>

		<Example title="From history" align="start">
			<FromHistory />
		</Example>

		<Example title="Custom label" align="start">
			<CustomLabel />
		</Example>

		<Example title="Manual" align="start">
			<Streaming auto={false} />
		</Example>

		<Example title="In a transcript" align="start">
			<Transcript />
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.examples :global(.demo),
	.examples :global(.blocks) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		max-inline-size: 40rem;
		min-inline-size: 0;
	}

	.examples :global(.blocks) {
		gap: var(--palta-space-1);
	}

	.examples :global(.controls) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.examples :global(.note) {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.examples :global(.transcript) {
		block-size: 24rem;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-base);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.examples :global(.turn) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.examples :global(.column) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		padding: var(--palta-space-4);
	}

	/* Forced colors drop the transcript's box-shadow ring, so it takes an outline. */
	@media (forced-colors: active) {
		.examples :global(.transcript) {
			outline: 1px solid CanvasText;
		}
	}
</style>
