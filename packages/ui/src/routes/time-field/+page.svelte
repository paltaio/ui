<script lang="ts">
	import { Config, Field, TimeField } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let meeting = $state('');
	let departure = $state('09:30');
	let start = $state('15:05');
	let local = $state('09:30');
	let ends = $state('');
	let archived = $state('18:00');
</script>

<ComponentPage name="TimeField" doc="time-field" imports={['Field', 'TimeField']}>
	<Example title="Meeting time">
		<div class="column">
			<Field label="Starts at">
				{#snippet child({ props })}
					<TimeField {...props} bind:value={meeting} />
				{/snippet}
			</Field>
			<output>{meeting || 'none'}</output>
		</div>
	</Example>

	<Example title="24 hours">
		<div class="column">
			<Field label="Departure">
				{#snippet child({ props })}
					<TimeField {...props} bind:value={departure} hourCycle={24} />
				{/snippet}
			</Field>
			<output>{departure || 'none'}</output>
		</div>
	</Example>

	<Example title="Day period first">
		<div class="column">
			<Config locale="ko">
				<Field label="Start time">
					{#snippet child({ props })}
						<TimeField {...props} bind:value={start} />
					{/snippet}
				</Field>
			</Config>
			<output>{start || 'none'}</output>
		</div>
	</Example>

	<Example title="Right to left">
		<div class="column">
			<div dir="rtl" lang="ar-EG">
				<Config dir="rtl" locale="ar-EG">
					<Field label="Time">
						{#snippet child({ props })}
							<TimeField {...props} bind:value={local} />
						{/snippet}
					</Field>
				</Config>
			</div>
			<output>{local || 'none'}</output>
		</div>
	</Example>

	<Example title="Invalid">
		<div class="column">
			<Field label="Ends at" error="Enter a time">
				{#snippet child({ props })}
					<TimeField {...props} bind:value={ends} />
				{/snippet}
			</Field>
			<output>{ends || 'none'}</output>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Archived at">
				{#snippet child({ props })}
					<TimeField {...props} bind:value={archived} disabled />
				{/snippet}
			</Field>
			<output>{archived || 'none'}</output>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-4);
	}

	output {
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
	}
</style>
