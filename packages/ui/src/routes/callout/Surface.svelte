<!--
Surface callouts: every tone with a secondary and a main action, a body without a title, and a
dismissible callout, at full width and in a 320px column. Each column brings back its own
dismissed callout.
-->
<script lang="ts">
	import { Button, Callout } from '#lib';
	import { iconBellFill } from '#lib/icons/index.js';

	const shown = $state({ wide: true, narrow: true });
</script>

{#snippet tones(column: 'wide' | 'narrow')}
	<Callout variant="surface" title="Session archived">
		It is read-only until you restore it.
		{#snippet actions()}
			<Button size="sm">Export</Button>
			<Button size="sm" variant="primary">Restore</Button>
		{/snippet}
	</Callout>
	<Callout variant="surface" tone="info" title="build-03 asks to join the hub">
		It has no kit yet.
		{#snippet actions()}
			<Button size="sm">Decline</Button>
			<Button size="sm" variant="primary">Pair</Button>
		{/snippet}
	</Callout>
	<Callout variant="surface" tone="success" title="build-02 paired">
		It can run sessions now.
		{#snippet actions()}
			<Button size="sm">View host</Button>
			<Button size="sm" variant="primary">Start a session</Button>
		{/snippet}
	</Callout>
	<Callout variant="surface" tone="warning" title="Weekly quota 92% used">
		It resets Monday at 09:00.
		{#snippet actions()}
			<Button size="sm">View usage</Button>
			<Button size="sm" variant="primary">Upgrade</Button>
		{/snippet}
	</Callout>
	<Callout variant="surface" tone="danger" title="build-01 is offline">
		Its sessions are paused.
		{#snippet actions()}
			<Button size="sm">Reconnect</Button>
			<Button size="sm" variant="danger">Remove host</Button>
		{/snippet}
	</Callout>
	<Callout variant="surface" tone="warning">
		This session is read-only while another device edits it.
	</Callout>
	{#if shown[column]}
		<Callout
			variant="surface"
			title="Get notified when a session needs you"
			icon={iconBellFill}
			onDismiss={() => (shown[column] = false)}
		>
			A notification shows when a session waits for an answer.
			{#snippet actions()}
				<Button size="sm">Turn on notifications</Button>
			{/snippet}
		</Callout>
	{:else}
		<div>
			<Button size="sm" onclick={() => (shown[column] = true)}>Show the callout again</Button>
		</div>
	{/if}
{/snippet}

<div class="columns">
	<div class="column wide">{@render tones('wide')}</div>
	<div class="column narrow">{@render tones('narrow')}</div>
</div>

<style>
	.columns {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.column {
		display: grid;
		gap: var(--palta-space-3);
		max-inline-size: 100%;
	}

	.wide {
		inline-size: 720px;
	}

	.narrow {
		inline-size: 320px;
	}
</style>
