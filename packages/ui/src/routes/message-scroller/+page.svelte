<script lang="ts">
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import ChangingSizes from './ChangingSizes.svelte';
	import EmptyTranscript from './EmptyTranscript.svelte';
	import LargeTranscript from './LargeTranscript.svelte';
	import LongHistory from './LongHistory.svelte';
	import NarrowScreen from './NarrowScreen.svelte';
	import StreamingReply from './StreamingReply.svelte';
</script>

<ComponentPage name="MessageScroller" doc="message-scroller">
	<div class="examples">
		<Example title="Streaming reply">
			<StreamingReply />
		</Example>

		<Example title="Long history">
			<LongHistory />
		</Example>

		<Example title="Messages that change size">
			<ChangingSizes />
		</Example>

		<Example title="Empty transcript">
			<EmptyTranscript />
		</Example>

		<Example title="Narrow screen">
			<NarrowScreen />
		</Example>

		<Example title="Two thousand messages">
			<LargeTranscript />
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	/* One column as wide as the stage, so a wide code block scrolls in its message. */
	.examples :global(.demo) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		min-inline-size: 0;
	}

	.examples :global(.controls) {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--palta-space-3);
	}

	.examples :global(.note) {
		margin: 0;
		margin-inline-start: auto;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-control-md);
	}

	.examples :global(.transcript) {
		block-size: 26rem;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-base);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.examples :global(.transcript.tall) {
		block-size: 30rem;
	}

	.examples :global(.transcript.short) {
		block-size: 22rem;
	}

	.examples :global(.transcript.fill) {
		flex: 1 1 0;
		block-size: auto;
		border-end-start-radius: 0;
		border-end-end-radius: 0;
	}

	.examples :global(.start) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--palta-space-2);
		padding-block: var(--palta-space-3);
	}

	.examples :global(.start-note) {
		margin: 0;
		padding-block: var(--palta-space-3);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		text-align: center;
	}

	.examples :global(.start > .start-note) {
		padding-block: 0;
	}

	/* In the messages block, which fills the viewport, so it centers in the space below the start. */
	.examples :global(.empty) {
		margin-block: auto;
	}

	.examples :global(.phone) {
		display: flex;
		flex-direction: column;
		inline-size: min(360px, 100%);
		block-size: 36rem;
	}

	.examples :global(.composer) {
		padding: var(--palta-space-2);
		border-end-start-radius: var(--palta-radius-md);
		border-end-end-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-base);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	/* Forced colors drop the box shadow that edges these demos, so they take an outline. */
	@media (forced-colors: active) {
		.examples :global(.transcript),
		.examples :global(.composer) {
			outline: 1px solid CanvasText;
		}
	}
</style>
