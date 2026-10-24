<script lang="ts">
	import { Config, Prose, Question } from '#lib';
	import type { QuestionAnswers } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import Demo from './Demo.svelte';
	import { database, entries, notes, release, several } from './questions.js';

	const recorded: QuestionAnswers = {
		build: { selected: ['Release'] },
		checks: {
			selected: ['Lint', 'Unit tests'],
			other: 'Benchmarks',
			notes: 'Run the slow ones last.'
		},
		extra: { text: 'It fails on arm64 only.' }
	};
</script>

{#snippet childLink()}
	<a class="link" href="#test-runner">Open test-runner</a>
{/snippet}

{#snippet notesPreview(option: { preview?: string })}
	<Prose size="small">
		{#each option.preview?.split('\n') ?? [] as line (line)}
			<p>{line}</p>
		{/each}
	</Prose>
{/snippet}

<ComponentPage name="Question" imports={['Question']}>
	<div class="examples">
		<Example title="Single choice" align="start">
			<Demo questions={database} />
		</Example>

		<Example title="Several questions" align="start">
			<Demo questions={several} />
		</Example>

		<Example title="Previews" align="start">
			<Demo questions={release} />
			<Demo questions={notes} preview={notesPreview} />
		</Example>

		<Example title="From a child agent" align="start">
			<Demo questions={database} source="test-runner" header={childLink} />
		</Example>

		<Example title="Settled" align="start">
			<div class="settled">
				<Question questions={several} status="answered" answers={recorded} />
				<Question questions={several} status="answered" statusLabel="Answered on another device" />
				<Question questions={database} status="expired" />
				<Question questions={database} status="canceled" />
			</div>
		</Example>

		<Example title="Send errors" align="start">
			<Demo questions={several} failFirst otherDevice />
		</Example>

		<Example title="Narrow" align="start">
			<div class="narrow">
				<Demo questions={several} />
			</div>
		</Example>

		<Example title="Right to left" align="start">
			<Config dir="rtl">
				<div class="rtl" dir="rtl">
					<Demo questions={entries} />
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
	.rtl {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		max-inline-size: 40rem;
		min-inline-size: 0;
	}

	.narrow {
		inline-size: 360px;
		max-inline-size: 100%;
	}

	.settled {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		align-items: start;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.examples :global(.controls) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.examples :global(.readout) {
		display: grid;
		gap: var(--palta-space-1);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		overflow-wrap: anywhere;
	}

	.examples :global(.readout > p) {
		margin: 0;
	}

	.link {
		color: var(--palta-color-content-secondary);
	}
</style>
