<script lang="ts">
	import { Button, Field, Kbd, Textarea } from '#lib';
	import { iconSend } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const changelog = [
		'Rotate TLS certificates on the public load balancers.',
		'Move the invoices table to the new storage pool.',
		'Raise the worker group to 6 hosts.',
		'Pin snapshot nightly-0612 for the audit.',
		'Patch the kernel on build-01 and build-02.',
		'Retire cache-01 after the traffic moves to cache-02.',
		'Turn on health checks for the edge-cache group.'
	].join('\n');

	const notes = $state([
		{ id: 1, text: 'Paused the rollout on web-03 while its health check settles.' },
		{ id: 2, text: 'Health check passed. Resuming with web-04.' }
	]);
	let draft = $state('');

	function send() {
		const text = draft.trim();
		if (!text) return;
		notes.push({ id: notes.length + 1, text });
		draft = '';
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		send();
	}
</script>

<ComponentPage name="Textarea" imports={['Field', 'Textarea']}>
	<Example title="Rows">
		<div class="column">
			<Field label="Release notes" description="Starts at 3 lines and grows with the text.">
				{#snippet child({ props })}
					<Textarea {...props} />
				{/snippet}
			</Field>
			<Field label="Changes" description="Grows to 5 lines, then scrolls.">
				{#snippet child({ props })}
					<Textarea {...props} rows={2} maxRows={5} value={changelog} />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="States">
		<div class="column">
			<Field label="Reason">
				{#snippet child({ props })}
					<Textarea {...props} rows={2} value="Scheduled maintenance" disabled />
				{/snippet}
			</Field>
			<Field label="Rollback plan" description="Set by the group owner.">
				{#snippet child({ props })}
					<Textarea
						{...props}
						rows={2}
						value="Restore the snapshot taken before the update."
						readonly
					/>
				{/snippet}
			</Field>
			<Field label="Summary" error="Write a summary of at most 140 characters.">
				{#snippet child({ props })}
					<Textarea
						{...props}
						rows={2}
						value="Rotated every certificate on the public load balancers, then restarted the proxies one group at a time, waiting for the health checks of each group before going on to the next one."
					/>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Composer">
		<div class="composer">
			<ul class="notes" aria-label="Notes on deploy 4f2a1c">
				{#each notes as note (note.id)}
					<li>{note.text}</li>
				{/each}
			</ul>
			<form
				onsubmit={(event) => {
					event.preventDefault();
					send();
				}}
			>
				<Textarea
					bind:value={draft}
					rows={1}
					maxRows={6}
					placeholder="Add a note"
					aria-label="Note"
					aria-keyshortcuts="Control+Enter Meta+Enter"
					{onkeydown}
				/>
				<Button type="submit" variant="primary" icon={iconSend} aria-label="Send note" />
			</form>
			<p class="hint"><Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> to send</p>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 24rem);
	}

	.composer {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 28rem);
	}

	.notes {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.notes li {
		white-space: pre-line;
		padding: var(--palta-space-2) var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-state-hover);
	}

	/*
	 * Pretty, or balance where pretty is missing, so the text does not end on one word.
	 * Browsers balance only a few lines; past that the text wraps line by line.
	 */
	@supports (text-wrap-style: pretty) {
		.notes li {
			text-wrap-style: pretty;
		}
	}

	@supports (text-wrap-style: balance) and (not (text-wrap-style: pretty)) {
		.notes li {
			text-wrap-style: balance;
		}
	}

	form {
		display: flex;
		align-items: flex-end;
		gap: var(--palta-space-2);
	}

	.hint {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
