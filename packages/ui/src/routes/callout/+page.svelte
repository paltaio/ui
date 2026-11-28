<script lang="ts">
	import { Button, Callout, Config, Dialog } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import AmongControls from './AmongControls.svelte';
	import Dismissible from './Dismissible.svelte';
	import Surface from './Surface.svelte';
	import Tones from './Tones.svelte';
	import WithActions from './WithActions.svelte';

	let failed = $state(false);
	let update = $state(false);
	const status = $derived(update ? 'An update is ready' : '');
</script>

<ComponentPage name="Callout" imports={['Button', 'Callout']}>
	<Example title="Among controls" align="start">
		<AmongControls />
	</Example>

	<Example title="Tones" align="start">
		<Tones />
	</Example>

	<Example title="With actions" align="start">
		<WithActions />
	</Example>

	<Example title="Dismissible" align="start">
		<Dismissible />
	</Example>

	<Example title="Surface" align="start">
		<Surface />
	</Example>

	<Example title="Body only" align="start">
		<div class="stack">
			<Callout tone="warning">This session is read-only while another device edits it.</Callout>
			<Callout tone="info">
				Sessions you have not opened for 30 days move to the archive. They keep their messages,
				files and settings, and opening one moves it back to the list. Archived sessions do not
				count toward the session limit of the workspace, and they are deleted for good after a year
				unless someone pins them.
			</Callout>
		</div>
	</Example>

	<Example title="Announced" align="start">
		<div class="stack">
			<div class="row">
				<Button onclick={() => (failed = true)}>Send</Button>
				<Button onclick={() => (update = true)}>Check for updates</Button>
			</div>
			<p class="visually-hidden" role="status">{status}</p>
			{#if failed}
				<Callout tone="danger" alert title="Message not sent">
					build-01 closed the connection before the turn started.
					{#snippet actions()}
						<Button size="sm" onclick={() => (failed = false)}>Send again</Button>
					{/snippet}
				</Callout>
			{/if}
			{#if update}
				<Callout tone="info" title="An update is ready" onDismiss={() => (update = false)}>
					Restart the app to install it.
				</Callout>
			{/if}
		</div>
	</Example>

	<Example title="Narrow" align="start">
		<div class="columns">
			<div class="column narrow">
				<WithActions />
				<Dismissible />
			</div>
			<div class="column wide">
				<WithActions />
				<Dismissible />
			</div>
		</div>
	</Example>

	<Example title="On surfaces" align="start">
		<div class="stack">
			<div class="surface canvas"><Tones /></div>
			<div class="surface card"><Tones /></div>
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props}>Open in a dialog</Button>
					{/snippet}
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Title>Callouts in a dialog</Dialog.Title>
					<Tones />
					<div class="end">
						<Dialog.Close>
							{#snippet child({ props })}
								<Button {...props}>Close</Button>
							{/snippet}
						</Dialog.Close>
					</div>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	</Example>

	<Example title="Right to left" align="start">
		<Config dir="rtl">
			<div class="stack" dir="rtl">
				<WithActions />
				<Dismissible />
			</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}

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

	.narrow {
		inline-size: 320px;
	}

	.wide {
		inline-size: 720px;
	}

	.surface {
		padding: var(--palta-space-4);
		border-radius: var(--palta-radius-lg);
	}

	.canvas {
		background-color: var(--palta-color-surface-canvas);
	}

	.card {
		background-color: var(--palta-color-surface-card);
		box-shadow: inset 0 0 0 1px var(--palta-color-border-subtle);
	}

	.end {
		display: flex;
		justify-content: flex-end;
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Forced colors drop the card's shadow edge, so it takes an outline. */
	@media (forced-colors: active) {
		.card {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
