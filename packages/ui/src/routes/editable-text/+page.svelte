<script lang="ts">
	import { Button, EditableText, Kbd } from '#lib';
	import { iconCheck, iconClose, iconEdit } from '#lib/icons/index.js';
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

	let title = $state('Nightly backup, eu-west');
</script>

<ComponentPage name="EditableText" doc="editable-text">
	<Example title="Name">
		<div class="row">
			<EditableText.Root bind:value={name} bind:editing={renaming} onCommit={saveName}>
				<EditableText.Field editOn="dblclick" label="Session name" class="text" />
				<EditableText.Cancel>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={iconClose}
							aria-label="Cancel renaming"
							class={[!renaming && 'idle']}
						/>
					{/snippet}
				</EditableText.Cancel>
				<EditableText.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={renaming ? iconCheck : iconEdit}
							aria-label={renaming ? 'Done renaming' : 'Rename session'}
						/>
					{/snippet}
				</EditableText.Trigger>
			</EditableText.Root>
		</div>
	</Example>

	<Example title="Note">
		<div class="column">
			<div class="row">
				<EditableText.Root bind:value={note} bind:editing={noting}>
					<EditableText.Field multiline maxRows={6} label="Note" class="text" />
					<EditableText.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								size="sm"
								variant="ghost"
								icon={noting ? iconCheck : iconEdit}
								aria-label={noting ? 'Done editing note' : 'Edit note'}
							/>
						{/snippet}
					</EditableText.Trigger>
				</EditableText.Root>
			</div>
			<p class={['hint', !noting && 'idle']}><Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> to save</p>
		</div>
	</Example>

	<Example title="Empty">
		<div class="row">
			<EditableText.Root
				bind:value={description}
				onCommit={() => (description = description.trim())}
			>
				<EditableText.Field
					multiline
					maxRows={6}
					editOn="click"
					placeholder="Add a description"
					label="Description"
					class="text"
				/>
				<EditableText.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={props['data-state'] === 'editing' ? iconCheck : iconEdit}
							aria-label={props['data-state'] === 'editing'
								? 'Done editing description'
								: 'Edit description'}
						/>
					{/snippet}
				</EditableText.Trigger>
			</EditableText.Root>
		</div>
	</Example>

	<Example title="Title">
		<h2 class="title">
			<EditableText.Root bind:value={title}>
				<EditableText.Field editOn="dblclick" label="Session title" class="text" />
			</EditableText.Root>
		</h2>
	</Example>
</ComponentPage>

<style>
	/* The stage centers its content; examples that grow while editing keep their top in place. */
	.column,
	.row {
		align-self: flex-start;
	}

	.column {
		display: grid;
		gap: var(--palta-space-4);
	}

	/*
	 * The buttons line up with the first line of the field and keep their place as it grows. One line
	 * of body text is centered in a box as tall as a medium control.
	 */
	.row {
		display: flex;
		align-items: flex-start;
		gap: var(--palta-space-3);
		inline-size: min(100%, 28rem);
	}

	.row > :global(.text) {
		flex: 1;
	}

	.row > :global(.palta-button) {
		margin-block-start: calc((var(--palta-control-md) - var(--palta-control-sm)) / 2);
	}

	.title {
		inline-size: min(100%, 28rem);
		margin: 0;
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-title);
		line-height: var(--palta-leading-title);
		letter-spacing: var(--palta-tracking-title);
		font-weight: var(--palta-weight-strong);
	}

	.hint {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	/*
	 * The hint and Cancel keep their place while not editing, so the field keeps its width and the
	 * examples below do not move.
	 */
	.idle,
	.row > :global(.idle) {
		visibility: hidden;
	}
</style>
