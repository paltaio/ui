<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { AlertDialog, Button, Field } from '#lib';
	import { iconSnapshot } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let snapshots = $state(['nightly-0412', 'nightly-0411', 'weekly-14']);
	/** The delete dialog, and the snapshot it asks about. */
	const deletion = $state({ open: false, target: '' });
	/** Set by the dialog's Delete button, read once the dialog has closed. */
	let confirmed = false;
	let list: HTMLUListElement;
	/** Each row's Delete button, by snapshot name. */
	const deleteButtons: Record<string, HTMLElement> = {};
	/** The dialog that waits for a request, the request's state, and whether it is set to fail. */
	const wait = $state({ open: false, removing: false, error: '', fail: false });
	/** Counts requests, so only the latest one changes the dialog. */
	let request = 0;

	function deleteButton(name: string): Attachment<HTMLElement> {
		return (node) => {
			deleteButtons[name] = node;
			return () => delete deleteButtons[name];
		};
	}

	function ask(name: string) {
		deletion.target = name;
		confirmed = false;
		deletion.open = true;
	}

	/**
	 * Its cleanup runs once the dialog has closed and left the page, after focus went back to the
	 * row's Delete button. Focus then moves to the next row, the previous one, or the list.
	 */
	function removeOnClose() {
		return async () => {
			if (!confirmed) return;
			const index = snapshots.indexOf(deletion.target);
			snapshots = snapshots.filter((snapshot) => snapshot !== deletion.target);
			await tick();
			const next = snapshots[index] ?? snapshots[index - 1];
			(next ? deleteButtons[next] : list)?.focus();
		};
	}

	/**
	 * A request from before the dialog last opened or closed no longer changes it. A close leaves
	 * the content as it is through the exit; an open starts clear.
	 */
	function reset(open: boolean) {
		request++;
		if (!open) return;
		wait.removing = false;
		wait.error = '';
	}

	async function removeAll(event: MouseEvent) {
		event.preventDefault();
		const id = ++request;
		wait.removing = true;
		wait.error = '';
		try {
			await new Promise((resolve, reject) => setTimeout(wait.fail ? reject : resolve, 1500));
			if (id === request) wait.open = false;
		} catch {
			if (id === request) wait.error = 'The hosts did not confirm. No snapshot was deleted.';
		} finally {
			if (id === request) wait.removing = false;
		}
	}
</script>

{#snippet cancel(label: string)}
	<AlertDialog.Cancel>
		{#snippet child({ props })}
			<Button {...props}>{label}</Button>
		{/snippet}
	</AlertDialog.Cancel>
{/snippet}

<ComponentPage name="AlertDialog" doc="alert-dialog" imports={['AlertDialog', 'Button']}>
	<Example title="Delete confirmation">
		<ul class="list" bind:this={list} tabindex="-1" aria-label="Snapshots">
			{#each snapshots as name (name)}
				<li>
					<span class="name">{name}</span>
					<Button
						{@attach deleteButton(name)}
						variant="ghost"
						size="sm"
						aria-label="Delete {name}"
						aria-haspopup="dialog"
						onclick={() => ask(name)}
					>
						Delete
					</Button>
				</li>
			{:else}
				<li class="meta">No snapshots left. Reload the page to get them back.</li>
			{/each}
		</ul>
		<AlertDialog.Root bind:open={deletion.open}>
			<AlertDialog.Content {@attach removeOnClose}>
				<AlertDialog.Header>
					<AlertDialog.Title>Delete {deletion.target}?</AlertDialog.Title>
					<AlertDialog.Description>
						The snapshot and its 3 incremental backups are removed. Hosts keep running.
					</AlertDialog.Description>
				</AlertDialog.Header>
				<AlertDialog.Footer>
					{@render cancel('Keep snapshot')}
					<AlertDialog.Action>
						{#snippet child({ props })}
							<Button {...props} variant="danger" onclick={() => (confirmed = true)}>Delete</Button>
						{/snippet}
					</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</Example>

	<Example title="Action that waits">
		<AlertDialog.Root bind:open={wait.open} onOpenChange={reset}>
			<AlertDialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="danger" icon={iconSnapshot}>Delete all snapshots</Button>
				{/snippet}
			</AlertDialog.Trigger>
			<AlertDialog.Content escapeKeydownBehavior={wait.removing ? 'ignore' : 'close'}>
				<AlertDialog.Header>
					<AlertDialog.Title>Delete all snapshots?</AlertDialog.Title>
					<AlertDialog.Description>
						Every snapshot of the group is removed. The dialog stays open until the hosts confirm.
					</AlertDialog.Description>
				</AlertDialog.Header>
				{#if wait.error}
					<AlertDialog.Body>
						<p class="error" role="alert">{wait.error}</p>
					</AlertDialog.Body>
				{/if}
				<AlertDialog.Footer>
					<AlertDialog.Cancel>
						{#snippet child({ props })}
							<Button {...props} disabled={wait.removing}>Cancel</Button>
						{/snippet}
					</AlertDialog.Cancel>
					<AlertDialog.Action>
						{#snippet child({ props })}
							<Button {...props} variant="danger" loading={wait.removing} onclick={removeAll}>
								Delete all
							</Button>
						{/snippet}
					</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
		<Field label="Fail the request">
			{#snippet child({ props })}
				<input {...props} type="checkbox" class="palta-checkbox" bind:checked={wait.fail} />
			{/snippet}
		</Field>
	</Example>
</ComponentPage>

<style>
	.list {
		display: grid;
		inline-size: 100%;
		max-inline-size: calc(var(--palta-space-12) * 7);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-4);
		min-block-size: var(--palta-row-h);
	}

	.name {
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.meta {
		color: var(--palta-color-content-tertiary);
	}

	.error {
		color: var(--palta-color-status-danger);
	}
</style>
