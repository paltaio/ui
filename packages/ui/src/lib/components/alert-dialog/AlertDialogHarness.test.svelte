<script lang="ts">
	import Button from '../button/Button.svelte';
	import type { DialogEscapeKeydownBehavior } from '../dialog/types.js';
	import * as AlertDialog from './index.js';

	let {
		open = $bindable(false),
		onOpenChange,
		onAction,
		title = true,
		description = true,
		button = false,
		keepOpen = false,
		escapeKeydownBehavior,
		duration
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		onAction?: () => void;
		title?: boolean;
		description?: boolean;
		/** Renders the trigger, Cancel, and Action as `Button`s through `child`. */
		button?: boolean;
		/** Makes the action's click handler prevent the close. */
		keepOpen?: boolean;
		escapeKeydownBehavior?: DialogEscapeKeydownBehavior;
		/** Without it motion is reduced. */
		duration?: number;
	} = $props();

	function act(event: MouseEvent) {
		onAction?.();
		if (keepOpen) event.preventDefault();
	}
</script>

<input aria-label="Start" />

<div data-rm={duration === undefined ? '' : undefined}>
	<AlertDialog.Root bind:open {onOpenChange}>
		{#if button}
			<AlertDialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="danger">Delete</Button>
				{/snippet}
			</AlertDialog.Trigger>
		{:else}
			<!-- An unstyled button takes the engine's system colors. In a dark color scheme WebKit pairs
			white text with a light gray face, which fails the contrast check. -->
			<AlertDialog.Trigger style="color: inherit; background: none">Delete</AlertDialog.Trigger>
		{/if}
		<AlertDialog.Content {escapeKeydownBehavior} {duration} data-testid="content">
			{#if title}
				<AlertDialog.Title>Delete the snapshot?</AlertDialog.Title>
			{/if}
			{#if description}
				<AlertDialog.Description
					>The snapshot and its 3 backups are removed.</AlertDialog.Description
				>
			{/if}
			{#if button}
				<AlertDialog.Cancel>
					{#snippet child({ props })}
						<Button {...props}>Keep it</Button>
					{/snippet}
				</AlertDialog.Cancel>
				<AlertDialog.Action>
					{#snippet child({ props })}
						<Button {...props} variant="danger" onclick={act}>Delete snapshot</Button>
					{/snippet}
				</AlertDialog.Action>
			{:else}
				<AlertDialog.Cancel style="color: inherit; background: none">Keep it</AlertDialog.Cancel>
				<AlertDialog.Action style="color: inherit; background: none" onclick={act}>
					Delete snapshot
				</AlertDialog.Action>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Root>
</div>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
