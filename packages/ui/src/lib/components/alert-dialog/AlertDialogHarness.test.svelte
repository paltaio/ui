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
		actionFirst = false,
		escapeKeydownBehavior,
		duration,
		onCloseAutoFocus,
		parts = false,
		keepLine = false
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
		/** Puts the Action before Cancel. */
		actionFirst?: boolean;
		escapeKeydownBehavior?: DialogEscapeKeydownBehavior;
		/** Without it motion is reduced. */
		duration?: number;
		onCloseAutoFocus?: (event: Event) => void;
		/**
		 * Puts the title and the description in a header, a sentence in a body, and Cancel and
		 * Action in a footer.
		 */
		parts?: boolean;
		/** With `parts`, adds a paragraph to the body that a class keeps on one line. */
		keepLine?: boolean;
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
			<AlertDialog.Trigger>Delete</AlertDialog.Trigger>
		{/if}
		<AlertDialog.Content
			{escapeKeydownBehavior}
			{duration}
			{onCloseAutoFocus}
			data-testid="content"
		>
			{#if parts}
				<AlertDialog.Header>
					<AlertDialog.Title>Delete the snapshot?</AlertDialog.Title>
					<AlertDialog.Description
						>The snapshot and its 3 backups are removed.</AlertDialog.Description
					>
				</AlertDialog.Header>
				<AlertDialog.Body>
					Hosts restored from it keep their data.
					{#if keepLine}<p class="keep-line">nightly-0612</p>{/if}
				</AlertDialog.Body>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>Keep it</AlertDialog.Cancel>
					<AlertDialog.Action onclick={act}>Delete snapshot</AlertDialog.Action>
				</AlertDialog.Footer>
			{:else}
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
					{#if actionFirst}
						<AlertDialog.Action onclick={act}>Delete snapshot</AlertDialog.Action>
					{/if}
					<AlertDialog.Cancel>Keep it</AlertDialog.Cancel>
					{#if !actionFirst}
						<AlertDialog.Action onclick={act}>Delete snapshot</AlertDialog.Action>
					{/if}
				{/if}
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Root>
</div>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>

<style>
	/* In the components layer, so a text-wrap shorthand in the dialog's rule would override it. */
	@layer palta.components {
		:global(.keep-line) {
			white-space: nowrap;
		}
	}
</style>
