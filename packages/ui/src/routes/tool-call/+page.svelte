<script lang="ts">
	import { Config } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import Approval from './Approval.svelte';
	import InMessage from './InMessage.svelte';
	import LongOutput from './LongOutput.svelte';
	import Statuses from './Statuses.svelte';
	import StreamingOutput from './StreamingOutput.svelte';
</script>

<ComponentPage name="ToolCall" doc="tool-call">
	<div class="examples">
		<Example title="Statuses" align="start">
			<Statuses />
		</Example>

		<Example title="Approval" align="start">
			<Approval />
		</Example>

		<Example title="Long output" align="start">
			<LongOutput />
		</Example>

		<Example title="Streaming output" align="start">
			<StreamingOutput />
		</Example>

		<Example title="In a message" align="start">
			<InMessage />
		</Example>

		<Example title="Right to left" align="start">
			<Config dir="rtl">
				<div class="rtl" dir="rtl">
					<Statuses />
				</div>
			</Config>
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.examples :global(.demo),
	.examples :global(.calls),
	.rtl {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		max-inline-size: 40rem;
		min-inline-size: 0;
	}

	.examples :global(.calls) {
		gap: var(--palta-space-2);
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

	.examples :global(.column) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		padding: var(--palta-space-4);
	}

	/* Forced colors drop the transcript's box-shadow ring, so it takes an outline. */
	@media (forced-colors: active) {
		.examples :global(.transcript) {
			outline: 1px solid CanvasText;
		}
	}
</style>
