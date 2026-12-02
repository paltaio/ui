<!--
A chat input with `@` mentions, `/` commands at the start, files from a drop, a paste or the
file picker, simulated uploads, and the messages it sent. The value and the last callback show below.
-->
<script lang="ts">
	import {
		Button,
		DropdownMenu,
		DropZone,
		emptyValue,
		FileTrigger,
		Label,
		LabelText,
		Message,
		type ComposerValue,
		type LabelValue
	} from '#lib';
	import { Composer, type LabelState } from '#lib/composer.js';
	import { iconAttach } from '#lib/icons/index.js';
	import {
		commands,
		descriptions,
		icons,
		matching,
		mentionOf,
		people,
		type Command,
		type Person
	} from './data.js';
	import { Uploads } from './uploads.js';

	interface Props {
		label?: string;
		placeholder?: string;
		/** The name of the region of sent messages. */
		sentLabel?: string;
		value?: ComposerValue;
	}

	let {
		label = 'Message',
		placeholder = 'Write a message',
		sentLabel = 'Sent',
		value = $bindable(emptyValue())
	}: Props = $props();

	let composer: ReturnType<typeof Composer.Root> | undefined = $state();
	let query: { char: string; text: string } | null = $state(null);
	let sent: { id: number; value: ComposerValue }[] = $state.raw([]);
	let log = $state('');
	let nextSent = 1;

	const uploads = new Uploads(() => composer);
	$effect(() => () => uploads.destroy());

	const shownPeople = $derived(matching(people, query, '@'));
	const shownCommands = $derived(matching(commands, query, '/'));
	const json = $derived(JSON.stringify(value, null, 2));

	const fileNames = (files: File[]) => files.map((file) => file.name).join(', ');

	function onFiles(files: File[]) {
		log = `onFiles: ${fileNames(files)}`;
		return uploads.start(files);
	}

	function onSubmit(next: ComposerValue) {
		log = `onSubmit: ${next.pieces.length} pieces`;
		sent = [...sent, { id: nextSent++, value: next }];
		value = emptyValue();
	}

	function run(command: Command) {
		log = `onSelect: /${command.name}`;
		if (!command.label) composer?.clear();
	}

	function openProfile(person: string) {
		log = `onSelect: open the profile of ${person}`;
	}

	function remove(id: string) {
		uploads.stop(id);
		composer?.removeLabel(id);
	}
</script>

{#snippet chip(item: LabelValue, state: LabelState)}
	<Label
		text={item.text}
		icon={icons[item.kind]}
		description={descriptions[item.kind]}
		status={state.status}
		progress={state.progress}
	>
		{#snippet actions()}
			{#if state.status === 'error'}
				<DropdownMenu.Item onSelect={() => uploads.retry(item.id, item.text === 'fails.txt')}>
					Retry
				</DropdownMenu.Item>
			{/if}
			<DropdownMenu.Item onSelect={() => remove(item.id)}>Remove</DropdownMenu.Item>
			{#if item.kind === 'mention'}
				<DropdownMenu.Item onSelect={() => openProfile(item.text)}>Open profile</DropdownMenu.Item>
			{/if}
		{/snippet}
	</Label>
{/snippet}

{#snippet sentChip(item: LabelValue)}
	<Label text={item.text} icon={icons[item.kind]} href={item.href} />
{/snippet}

{#snippet person(entry: Person)}
	<Composer.Item value={entry.id} label={mentionOf(entry)}>
		{entry.name}
	</Composer.Item>
{/snippet}

<div class="chat">
	<section class="sent" aria-label={sentLabel}>
		{#each sent as message (message.id)}
			<Message.Root align="end" variant="bubble" label="You said">
				<Message.Body><LabelText value={message.value} label={sentChip} /></Message.Body>
			</Message.Root>
		{:else}
			<p class="hint">Sent messages show here.</p>
		{/each}
	</section>

	<DropZone class="zone" onFiles={(files) => composer?.insertLabel(...onFiles(files))}>
		<Composer.Root
			bind:this={composer}
			bind:value
			bind:query
			class="composer"
			triggers={[{ char: '@' }, { char: '/', start: 'input' }]}
			label={chip}
			{onFiles}
			onReject={(files) => (log = `onReject: ${fileNames(files)}`)}
			{onSubmit}
		>
			<Composer.Input {label} {placeholder} maxRows={6} />
			<Composer.Picker>
				{#if query?.char === '/'}
					{#each shownCommands as command (command.name)}
						<Composer.Item value={command.name} label={command.label} onSelect={() => run(command)}>
							/{command.name}
							{#snippet detail()}{command.detail}{/snippet}
						</Composer.Item>
					{:else}
						<Composer.Empty>No commands match</Composer.Empty>
					{/each}
				{:else}
					{#each shownPeople as entry (entry.id)}
						{@render person(entry)}
					{:else}
						<Composer.Empty>No people match</Composer.Empty>
					{/each}
				{/if}
			</Composer.Picker>
			<div class="toolbar">
				<FileTrigger onFiles={(files) => composer?.insertLabel(...onFiles(files))}>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" icon={iconAttach} aria-label="Attach files" />
					{/snippet}
				</FileTrigger>
				<span class="hint">Type @ to mention someone, / for a command</span>
				<Composer.Send />
			</div>
		</Composer.Root>
	</DropZone>

	<div class="panel">
		<h3>Last call</h3>
		<p class="log">{log || 'None yet'}</p>
		<h3>Value</h3>
		<pre dir="ltr">{json}</pre>
	</div>
</div>

<style>
	.chat {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: min(100%, 36rem);
	}

	.sent {
		display: grid;
		gap: var(--palta-space-3);
	}

	.hint {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	/*
	 * Pretty, or balance where pretty is missing, so the text does not end on one word.
	 * Browsers balance only a few lines; past that the text wraps line by line.
	 */
	@supports (text-wrap-style: pretty) {
		.hint {
			text-wrap-style: pretty;
		}
	}

	@supports (text-wrap-style: balance) and (not (text-wrap-style: pretty)) {
		.hint {
			text-wrap-style: balance;
		}
	}

	/* The stage has no padding, so the overlay grows only above and below. */
	.chat :global(.zone) {
		margin-block: calc(-1 * var(--palta-space-2));
		padding: var(--palta-space-2);
		border-radius: var(--palta-radius-lg);
	}

	.chat :global(.composer) {
		display: grid;
		gap: var(--palta-space-2);
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.toolbar .hint {
		flex: 1 1 auto;
		min-inline-size: 0;
	}

	.panel {
		display: grid;
		gap: var(--palta-space-2);
		min-inline-size: 0;
	}

	h3 {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		font-weight: var(--palta-weight-medium);
	}

	.log {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-state-hover);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	/* Forced colors drop the value's fill, so it takes an outline. */
	@media (forced-colors: active) {
		pre {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
