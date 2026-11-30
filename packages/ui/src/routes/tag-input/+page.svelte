<script lang="ts">
	import { Button, Card, Field, Input, TagInput } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const lowercase = (text: string) => text.trim().toLowerCase();

	let labels = $state(['frontend', 'backend']);
	let keywords = $state(['timeout', 'retry']);
	let reviewers = $state(['Jon Berg']);
	let saved = $state('');
	let many = $state([
		'onboarding',
		'billing',
		'search',
		'performance',
		'accessibility',
		'customer-feedback-from-the-quarterly-survey-and-the-support-ticket-backlog',
		'mobile',
		'api',
		'documentation',
		'localization',
		'security',
		'analytics',
		'release'
	]);
</script>

<ComponentPage name="TagInput" doc="tag-input" imports={['Field', 'TagInput']}>
	<Example title="In a field">
		<div class="column">
			<Field label="Labels" description="Saved in lowercase.">
				{#snippet child({ props })}
					<TagInput
						{...props}
						bind:value={labels}
						normalize={lowercase}
						placeholder="Add a label"
					/>
				{/snippet}
			</Field>
			<output class="value" aria-label="Labels value">{JSON.stringify(labels)}</output>
		</div>
	</Example>

	<Example title="Sizes">
		<div class="row">
			<TagInput size="sm" value={['draft', 'internal']} aria-label="Small labels" />
			<Button size="sm">Apply</Button>
		</div>
		<div class="row">
			<TagInput value={['draft', 'internal']} aria-label="Medium labels" />
			<Button>Apply</Button>
		</div>
	</Example>

	<Example title="States">
		<div class="column">
			<Field label="Archived labels">
				{#snippet child({ props })}
					<TagInput {...props} value={['legacy', 'v1']} disabled />
				{/snippet}
			</Field>
			<Field label="Topics" error="Use at most 3 topics.">
				{#snippet child({ props })}
					<TagInput {...props} value={['api', 'billing', 'search', 'mobile']} />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Filter bar">
		<div class="column">
			<div class="bar">
				<TagInput
					bind:value={keywords}
					size="sm"
					class="keywords"
					placeholder="Filter by keyword"
					aria-label="Keywords"
				/>
				<Button size="sm" disabled={keywords.length === 0} onclick={() => (keywords = [])}>
					Clear
				</Button>
			</div>
			<output class="value" aria-label="Keywords value">{JSON.stringify(keywords)}</output>
		</div>
	</Example>

	<Example title="In a form">
		<form
			class="column"
			onsubmit={(event) => {
				event.preventDefault();
				saved = JSON.stringify(reviewers);
			}}
		>
			<Card.Root>
				<Card.Section>
					<div class="fields">
						<Field label="Title">
							{#snippet child({ props })}
								<Input {...props} value="Quarterly report" />
							{/snippet}
						</Field>
						<Field label="Reviewers">
							{#snippet child({ props })}
								<TagInput {...props} bind:value={reviewers} />
							{/snippet}
						</Field>
					</div>
				</Card.Section>
				<Card.Footer>
					<Button size="sm" type="submit" variant="primary">Save</Button>
				</Card.Footer>
			</Card.Root>
			<output class="value" aria-label="Saved reviewers">{saved}</output>
		</form>
	</Example>

	<Example title="Many">
		<div class="column">
			<Field label="Keywords to watch">
				{#snippet child({ props })}
					<TagInput {...props} bind:value={many} />
				{/snippet}
			</Field>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 24rem);
	}

	.fields {
		display: grid;
		gap: var(--palta-space-4);
	}

	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
		gap: var(--palta-space-2);
		inline-size: min(100%, 24rem);
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: var(--palta-space-2);
	}

	.bar :global(.keywords) {
		flex: none;
		inline-size: 14rem;
	}

	.value {
		min-block-size: var(--palta-leading-mono);
		color: var(--palta-color-content-secondary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}
</style>
