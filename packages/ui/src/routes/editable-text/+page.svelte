<script lang="ts">
	import { Button, EditableText, Kbd } from '#lib';
	import { iconCheck, iconEdit } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let name = $state('Deploy web tier');
	let renaming = $state(false);
	let saved = 'Deploy web tier';

	/** Keeps the last name that was not blank. */
	function saveName() {
		if (name.trim()) saved = name.trim();
		name = saved;
	}

	let note = $state(
		'Paused the rollout on web-03 while its health check settles.\nResume with web-04 after the cache warms up.'
	);
	let noting = $state(false);

	let description = $state('');
	let describing = $state(false);
</script>

<ComponentPage name="EditableText">
	<Example title="Name">
		<div class="row">
			<EditableText
				bind:value={name}
				bind:editing={renaming}
				editOn="dblclick"
				label="Session name"
				class="text"
				onCommit={saveName}
			/>
			<Button
				size="sm"
				variant="ghost"
				icon={renaming ? iconCheck : iconEdit}
				aria-label={renaming ? 'Done renaming' : 'Rename session'}
				class="edit"
				onclick={() => (renaming = !renaming)}
			/>
		</div>
	</Example>

	<Example title="Note">
		<div class="column">
			<div class="row">
				<EditableText
					bind:value={note}
					bind:editing={noting}
					multiline
					maxRows={6}
					label="Note"
					class="text"
				/>
				<Button
					size="sm"
					variant="ghost"
					icon={noting ? iconCheck : iconEdit}
					aria-label={noting ? 'Done editing note' : 'Edit note'}
					class="edit"
					onclick={() => (noting = !noting)}
				/>
			</div>
			<p class="hint"><Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> to save</p>
		</div>
	</Example>

	<Example title="Empty">
		<div class="row">
			<EditableText
				bind:value={description}
				bind:editing={describing}
				multiline
				editOn="click"
				placeholder="Add a description"
				label="Description"
				class="text"
			/>
			<Button
				size="sm"
				variant="ghost"
				icon={describing ? iconCheck : iconEdit}
				aria-label={describing ? 'Done editing description' : 'Edit description'}
				class="edit"
				onclick={() => (describing = !describing)}
			/>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-2);
	}

	.row {
		display: flex;
		align-items: flex-start;
		gap: var(--palta-space-2);
		inline-size: min(100%, 28rem);
	}

	.row > :global(.text) {
		flex: 1;
	}

	/* The button sits level with the first line of text. */
	.row > :global(.edit) {
		margin-block-start: calc((var(--palta-control-md) - var(--palta-control-sm)) / 2);
	}

	.hint {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
