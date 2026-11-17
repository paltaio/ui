<!--
@component
A run's tabs with nothing to show in some of them: Failed is kept with no count, Artifacts is left
out while the run has none, and Metrics is disabled until a monitoring agent runs.
-->
<script lang="ts">
	import { Switch, Tabs } from '#lib';

	let tab = $state('overview');
	let artifacts = $state(true);

	function setArtifacts(on: boolean) {
		artifacts = on;
		if (!on && tab === 'artifacts') tab = 'overview';
	}
</script>

<div class="empty">
	<Tabs.Root bind:value={tab}>
		<Tabs.List size="sm" aria-label="Run">
			<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
			<Tabs.Trigger value="steps" count={6}>Steps</Tabs.Trigger>
			<Tabs.Trigger value="failed" count={0}>Failed</Tabs.Trigger>
			{#if artifacts}
				<Tabs.Trigger value="artifacts" count={2}>Artifacts</Tabs.Trigger>
			{/if}
			<Tabs.Trigger value="metrics" disabled>Metrics</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="overview">
			<p class="summary">
				Finished in 4 min 12 s. Metrics need the monitoring agent on this worker.
			</p>
		</Tabs.Content>
		<Tabs.Content value="steps">
			<p class="summary">Checkout, install, build, test, package and upload.</p>
		</Tabs.Content>
		<Tabs.Content value="failed">
			<p class="summary">No failed steps.</p>
		</Tabs.Content>
		{#if artifacts}
			<Tabs.Content value="artifacts">
				<p class="summary">web-4.18.2.tar.gz and coverage.json</p>
			</Tabs.Content>
		{/if}
	</Tabs.Root>
	<label class="option">
		<Switch size="sm" checked={artifacts} onCheckedChange={setArtifacts} />
		Has artifacts
	</label>
</div>

<style>
	.empty {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.summary {
		padding-block: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.option {
		display: inline-flex;
		align-items: center;
		gap: var(--palta-space-2);
		justify-self: start;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
