<!--
The palette and its Trigger after a first field, beside a Notes field, a medium Input with a plain
Kbd at its end, an editor, and a Dialog of the harness's own. Without `root` the palette opens on a
page whose items return where focus goes from `run`.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import * as Dialog from '../dialog/index.js';
	import Input from '../input/Input.svelte';
	import Kbd from '../kbd/Kbd.svelte';
	import * as CommandPalette from './index.js';
	import type { CommandItem, CommandPage, CommandRunContext } from './index.js';

	let {
		open = $bindable(false),
		pages = [],
		dialogOpen = $bindable(false),
		root,
		onOpenChange,
		onQueryChange,
		onRun,
		locale,
		duration,
		fast,
		customEmpty = false
	}: {
		open?: boolean;
		pages?: readonly CommandPage[];
		/** Opens the harness's own Dialog. */
		dialogOpen?: boolean;
		root?: CommandPage;
		onOpenChange?: (open: boolean) => void;
		onQueryChange?: (query: string) => void;
		onRun?: (item: CommandItem, context: CommandRunContext) => void;
		/** The `Config` locale around the palette. */
		locale?: string;
		/** Without it motion is reduced. */
		duration?: number;
		/** A `--palta-duration-fast` of the harness's own, which reduced motion leaves as it is. */
		fast?: string;
		/** Replaces the empty line with a snippet of the harness's own. */
		customEmpty?: boolean;
	} = $props();

	let notes: HTMLInputElement | null = $state(null);

	const focusPage: CommandPage = {
		id: 'root',
		label: 'Search',
		groups: [
			{
				id: 'focus',
				heading: 'Focus',
				items: [
					{ id: 'edit-notes', label: 'Edit notes', run: () => notes },
					{ id: 'keep-focus', label: 'Keep focus', run: () => null },
					{ id: 'return-focus', label: 'Return focus', run: () => {} }
				]
			}
		]
	};
</script>

{#snippet nothing(text: string)}
	<span>Nothing found for {text}</span>
{/snippet}

<input aria-label="Start" />

<Config {locale}>
	<div
		data-testid="page"
		data-rm={duration === undefined ? '' : undefined}
		style:--palta-duration-fast={fast}
		style="display: grid; gap: 16px; padding: 16px"
	>
		<CommandPalette.Root
			bind:open
			{pages}
			root={root ?? focusPage}
			{onOpenChange}
			{onQueryChange}
			{onRun}
		>
			<CommandPalette.Trigger />
			<CommandPalette.Content
				{duration}
				empty={customEmpty ? nothing : undefined}
				data-testid="content"
			/>
		</CommandPalette.Root>
		<Input aria-label="Notes" bind:ref={notes} />
		<Input aria-label="Reference">
			{#snippet end()}
				<Kbd>K</Kbd>
			{/snippet}
		</Input>
		<div
			contenteditable="true"
			role="textbox"
			tabindex="0"
			aria-label="Editor"
			aria-multiline="true"
		></div>
		<Dialog.Root bind:open={dialogOpen}>
			<Dialog.Content data-testid="other">
				<Dialog.Title>Server</Dialog.Title>
				<input aria-label="Server name" />
			</Dialog.Content>
		</Dialog.Root>
	</div>
</Config>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
