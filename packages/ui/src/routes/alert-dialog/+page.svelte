<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { AlertDialog, Button, Field } from '#lib';
	import { iconSnapshot } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let snapshots = $state(['nightly-0412', 'nightly-0411', 'weekly-14']);
	let deleteOpen = $state(false);
	/** The snapshot the delete dialog asks about. */
	let target = $state('');
	/** Set by the dialog's Delete button, read once the dialog has closed. */
	let confirmed = false;
	let list: HTMLUListElement;
	/** Each row's Delete button, by snapshot name. */
	const deleteButtons: Record<string, HTMLElement> = {};
	let waitOpen = $state(false);
	let removing = $state(false);
	let error = $state('');
	let fail = $state(false);
	/** Counts requests, so only the latest one changes the dialog. */
	let request = 0;

	function deleteButton(name: string): Attachment<HTMLElement> {
		return (node) => {
			deleteButtons[name] = node;
			return () => delete deleteButtons[name];
		};
	}

	function ask(name: string) {
		target = name;
		confirmed = false;
		deleteOpen = true;
	}

	/**
	 * Its cleanup runs once the dialog has closed and left the page, after focus went back to the
	 * row's Delete button. Focus then moves to the next row, the previous one, or the list.
	 */
	function removeOnClose() {
		return async () => {
			if (!confirmed) return;
			const index = snapshots.indexOf(target);
			snapshots = snapshots.filter((snapshot) => snapshot !== target);
			await tick();
			const next = snapshots[index] ?? snapshots[index - 1];
			(next ? deleteButtons[next] : list)?.focus();
		};
	}

	/** A request from before the dialog last opened or closed no longer changes it. */
	function reset() {
		request++;
		removing = false;
		error = '';
	}

	async function removeAll(event: MouseEvent) {
		event.preventDefault();
		const id = ++request;
		removing = true;
		error = '';
		try {
			await new Promise((resolve, reject) => setTimeout(fail ? reject : resolve, 1500));
			if (id === request) waitOpen = false;
		} catch {
			if (id === request) error = 'The hosts did not confirm. No snapshot was deleted.';
		} finally {
			if (id === request) removing = false;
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
		<AlertDialog.Root bind:open={deleteOpen}>
			<AlertDialog.Content {@attach removeOnClose}>
				<AlertDialog.Title>Delete {target}?</AlertDialog.Title>
				<AlertDialog.Description>
					The snapshot and its 3 incremental backups are removed. Hosts keep running.
				</AlertDialog.Description>
				<div class="actions">
					{@render cancel('Keep snapshot')}
					<AlertDialog.Action>
						{#snippet child({ props })}
							<Button {...props} variant="danger" onclick={() => (confirmed = true)}>Delete</Button>
						{/snippet}
					</AlertDialog.Action>
				</div>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</Example>

	<Example title="Action that waits">
		<AlertDialog.Root bind:open={waitOpen} onOpenChange={reset}>
			<AlertDialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="danger" icon={iconSnapshot}>Delete all snapshots</Button>
				{/snippet}
			</AlertDialog.Trigger>
			<AlertDialog.Content escapeKeydownBehavior={removing ? 'ignore' : 'close'}>
				<AlertDialog.Title>Delete all snapshots?</AlertDialog.Title>
				<AlertDialog.Description>
					Every snapshot of the group is removed. The dialog stays open until the hosts confirm.
				</AlertDialog.Description>
				{#if error}
					<p class="error" role="alert">{error}</p>
				{/if}
				<div class="actions">
					<AlertDialog.Cancel>
						{#snippet child({ props })}
							<Button {...props} disabled={removing}>Cancel</Button>
						{/snippet}
					</AlertDialog.Cancel>
					<AlertDialog.Action>
						{#snippet child({ props })}
							<Button {...props} variant="danger" loading={removing} onclick={removeAll}>
								Delete all
							</Button>
						{/snippet}
					</AlertDialog.Action>
				</div>
			</AlertDialog.Content>
		</AlertDialog.Root>
		<Field label="Fail the request">
			{#snippet child({ props })}
				<input {...props} type="checkbox" class="palta-checkbox" bind:checked={fail} />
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

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.error {
		color: var(--palta-color-status-danger);
	}
</style>
