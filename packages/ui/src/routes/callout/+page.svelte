<script lang="ts">
	import { Button, Callout, Card, Config, Dialog } from '#lib';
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
	<Example title="Among controls">
		<AmongControls />
	</Example>

	<Example title="Tones">
		<Tones />
	</Example>

	<Example title="With actions">
		<WithActions />
	</Example>

	<Example title="Dismissible">
		<Dismissible />
	</Example>

	<Example title="Surface">
		<Surface />
	</Example>

	<Example title="Body only">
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

	<Example title="Announced">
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

	<Example title="Narrow">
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

	<Example title="On surfaces">
		<div class="stack">
			<Tones />
			<Card.Root>
				<Card.Header>
					<Card.Title level={3}>Workspace</Card.Title>
				</Card.Header>
				<Card.Section>
					<Tones />
				</Card.Section>
			</Card.Root>
			<div>
				<Dialog.Root>
					<Dialog.Trigger>
						{#snippet child({ props })}
							<Button {...props}>Open the workspace status</Button>
						{/snippet}
					</Dialog.Trigger>
					<Dialog.Content>
						<Dialog.Header>
							<Dialog.Title>Workspace status</Dialog.Title>
						</Dialog.Header>
						<Dialog.Body>
							<Tones />
						</Dialog.Body>
						<Dialog.Footer>
							<Dialog.Close>
								{#snippet child({ props })}
									<Button {...props}>Done</Button>
								{/snippet}
							</Dialog.Close>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			</div>
		</div>
	</Example>

	<Example title="Right to left">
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

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
