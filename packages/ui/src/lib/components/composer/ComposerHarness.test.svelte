<!--
A composer between a "Start" field and the end of a DropZone, with `@` (people) and `/` (commands,
at the start of the input only) triggers. The picker lists the people or commands whose name holds
the query, or "No matches". Each label renders a Label with its kind's description, its state, and
with `withActions` a menu of "Remove" and "Copy text". Its wrapper carries `data-label-id`, `data-progress` and
`data-error`, and counts its mounts. Unless the test passes `onFiles` or sets `noFiles`, files
become file labels named after them. `onZoneFiles` gets the files the DropZone receives.
-->
<script module lang="ts">
	import type { LabelInit } from '../../index.js';

	export interface PickerItem {
		value: string;
		name: string;
		label?: LabelInit;
		text?: string;
		disabled?: boolean;
		onSelect?: (event: Event) => void;
	}

	const people: PickerItem[] = [
		{
			value: 'ana',
			name: 'Ana Ruiz',
			label: { kind: 'mention', text: '@ana', data: { user: 'u-ana' } }
		},
		{
			value: 'ben',
			name: 'Ben Okafor',
			label: { kind: 'mention', text: '@ben', data: { user: 'u-ben' } }
		}
	];

	export const fileLabels = (files: File[]): LabelInit[] =>
		files.map((file) => ({ kind: 'file', text: file.name }));
</script>

<script lang="ts">
	import type { Messages } from '../../config/messages.js';
	import Config from '../../config/Config.svelte';
	import { Composer } from '../../composer.js';
	import { Label, type ComposerValue, type LabelValue } from '../../index.js';
	import DropZone from '../drop-zone/DropZone.svelte';
	import * as DropdownMenu from '../dropdown-menu/index.js';

	type Patch = Parameters<ReturnType<typeof Composer.Root>['updateLabel']>[1];

	let {
		value = $bindable(),
		query = $bindable(null),
		onValueChange,
		onQueryChange,
		onSubmit,
		canSubmit,
		triggers = [{ char: '@' }, { char: '/', start: 'input' }],
		onFiles = fileLabels,
		noFiles = false,
		noInput = false,
		onReject,
		accept,
		multiple,
		onZoneFiles = () => {},
		disabled = false,
		items = people,
		onCommand = () => {},
		withActions = true,
		rows,
		maxRows,
		placeholder = 'Write a message',
		dir,
		messages
	}: {
		value?: ComposerValue;
		query?: { char: string; text: string } | null;
		onValueChange?: (value: ComposerValue) => void;
		onQueryChange?: (query: { char: string; text: string } | null) => void;
		onSubmit?: (value: ComposerValue) => void;
		// eslint-disable-next-line svelte/require-event-prefix -- returns a decision, not an event callback
		canSubmit?: (value: ComposerValue) => boolean;
		triggers?: readonly { char: string; start?: 'word' | 'input' }[];
		onFiles?: (files: File[]) => LabelInit[] | void;
		/** Renders the composer without `onFiles`. */
		noFiles?: boolean;
		/** Leaves out `Composer.Input`, so no editor mounts. */
		noInput?: boolean;
		onReject?: (files: File[]) => void;
		accept?: string;
		multiple?: boolean;
		onZoneFiles?: (files: File[]) => void;
		disabled?: boolean;
		/** The items `@` lists. */
		items?: PickerItem[];
		/** Called by the "/clear" command, which inserts nothing. */
		onCommand?: (event: Event) => void;
		withActions?: boolean;
		rows?: number;
		maxRows?: number;
		placeholder?: string;
		dir?: 'ltr' | 'rtl';
		messages?: Partial<Messages>;
	} = $props();

	const commands: PickerItem[] = $derived([
		{ value: 'summarize', name: '/summarize', label: { kind: 'command', text: '/summarize' } },
		{ value: 'sign', name: '/sign', text: 'Best, Ana' },
		{ value: 'clear', name: '/clear', onSelect: onCommand }
	]);

	const descriptions: Record<string, string> = {
		mention: 'Person',
		file: 'File',
		command: 'Command',
		link: 'Link'
	};

	const shown = $derived.by(() => {
		if (!query) return [];
		const text = query.text.toLowerCase();
		const source = query.char === '/' ? commands : items;
		return source.filter((item) => item.name.toLowerCase().includes(text));
	});

	let composer: ReturnType<typeof Composer.Root> | undefined = $state();

	let live = 0;
	let total = 0;
	const counted = () => {
		live++;
		total++;
		return () => {
			live--;
		};
	};

	/** How many label snippets are mounted now, and how many were ever mounted. */
	export const mounts = () => ({ live, total });
	export const current = () => $state.snapshot(value);
	export const currentQuery = () => $state.snapshot(query);
	export const insertLabel = (...labels: LabelInit[]) => composer?.insertLabel(...labels) ?? [];
	export const updateLabel = (id: string, patch: Patch) => composer?.updateLabel(id, patch);
	export const removeLabel = (id: string) => composer?.removeLabel(id);
	export const clear = () => composer?.clear();
	export const submit = () => composer?.submit();
	export const focus = () => composer?.focus();
</script>

{#snippet chip(
	label: LabelValue,
	state: { status: 'ready' | 'uploading' | 'error'; progress?: number; error?: string }
)}
	<span
		data-label-id={label.id}
		data-progress={state.progress}
		data-error={state.error}
		{@attach counted}
	>
		{#snippet menu()}
			<DropdownMenu.Item onSelect={() => composer?.removeLabel(label.id)}>Remove</DropdownMenu.Item>
			<DropdownMenu.Item>Copy text</DropdownMenu.Item>
		{/snippet}
		<Label
			text={label.text}
			description={descriptions[label.kind]}
			status={state.status}
			progress={state.progress}
			actions={withActions ? menu : undefined}
		/>
	</span>
{/snippet}

<Config {dir} {messages}>
	<div style="padding: 16px; inline-size: 480px; font-size: 16px">
		<input aria-label="Start" />
		<DropZone onFiles={onZoneFiles} data-testid="zone" style="padding: 8px">
			<Composer.Root
				bind:this={composer}
				bind:value
				bind:query
				{onValueChange}
				{onQueryChange}
				{onSubmit}
				{canSubmit}
				{triggers}
				onFiles={noFiles ? undefined : onFiles}
				{onReject}
				{accept}
				{multiple}
				{disabled}
				label={chip}
			>
				{#if !noInput}
					<Composer.Input label="Message" {placeholder} {rows} {maxRows} />
				{/if}
				<Composer.Picker>
					{#each shown as item (item.value)}
						<Composer.Item
							value={item.value}
							label={item.label}
							text={item.text}
							disabled={item.disabled}
							onSelect={item.onSelect}
						>
							{item.name}
						</Composer.Item>
					{:else}
						<Composer.Empty>No matches</Composer.Empty>
					{/each}
				</Composer.Picker>
				<Composer.Send />
			</Composer.Root>
		</DropZone>
	</div>
</Config>
