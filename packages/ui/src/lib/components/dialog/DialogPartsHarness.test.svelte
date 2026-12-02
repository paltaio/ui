<!--
A dialog, open unless `open` is false, with a title, a description, rows of text or fields and two
buttons, in parts or as plain children.
-->
<script lang="ts">
	import { Button, Dialog, Tabs } from '#lib';
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import type { DialogPart } from './dialog.svelte.js';
	import type { DialogHeight, DialogSide, DialogSize } from './types.js';

	let {
		open = $bindable(true),
		parts = true,
		set = ['header', 'body', 'footer'],
		size,
		height,
		sheetBelow,
		closeButton,
		side,
		handle,
		rows = 3,
		label,
		fields = false,
		focusable,
		button = false,
		wrap = false,
		headerTabs = false,
		autofocus,
		long = false,
		focusDialog = false,
		actions = 'pair',
		footerStart = false,
		footerNote,
		safeBottom = false,
		holder,
		duration,
		dir,
		messages
	}: {
		open?: boolean;
		/** Puts the content in a header, a body and a footer; without it the parts are plain children. */
		parts?: boolean;
		/** The parts, or the content of each as plain children. */
		set?: DialogPart[];
		size?: DialogSize;
		height?: DialogHeight;
		sheetBelow?: string;
		closeButton?: boolean;
		side?: DialogSide;
		handle?: boolean;
		/** The number of rows of text in the content. */
		rows?: number;
		/** The body's label. */
		label?: string;
		/** Makes each row a field. */
		fields?: boolean;
		/** The body's `focusable`. */
		focusable?: boolean;
		/** Puts a button after the rows. */
		button?: boolean;
		/** Puts a form around the parts and tabs around the header and body. */
		wrap?: boolean;
		/** Puts tabs around the parts of `set` but the footer, with a tab list at the end of the header. */
		headerTabs?: boolean;
		/**
		 * Puts tabs in the header and gives `autofocus` to a field that cannot take focus: one in the
		 * hidden panel of the second tab, or a disabled one in the first.
		 */
		autofocus?: 'hidden' | 'disabled';
		/** A title and a description that run over more than one line. */
		long?: boolean;
		/** Gives the dialog itself `autofocus`. */
		focusDialog?: boolean;
		/** The buttons: Cancel and Save, or two with labels too long for one row at 390px. */
		actions?: 'pair' | 'long';
		/** Gives the footer a `start` snippet. */
		footerStart?: boolean;
		/** A note the footer's `start` holds, with `data-testid="note"`, in place of `footerStart`'s. */
		footerNote?: string;
		/** Sets the content's `--palta-dialog-safe-bottom` to 30px. */
		safeBottom?: boolean;
		/** Puts an element after the parts, empty or holding an open dialog with parts. */
		holder?: 'empty' | 'nested';
		/** Without it motion is reduced. */
		duration?: number;
		dir?: 'ltr' | 'rtl';
		messages?: Partial<Messages>;
	} = $props();

	const title = $derived(
		long
			? 'Edit the update window, the snapshots and the health checks of every host in the group'
			: 'Edit group'
	);
	const description = $derived(
		long
			? 'The changes apply to the 6 hosts in the group, starting with the next update window of each.'
			: 'Applies to the 6 hosts in the group.'
	);
</script>

{#snippet heading()}
	<Dialog.Title>{title}</Dialog.Title>
	<Dialog.Description>{description}</Dialog.Description>
{/snippet}

{#snippet content()}
	<div data-testid="rows">
		{#each { length: rows }, index (index)}
			{#if fields}
				<input class="row" aria-label="Host {index + 1}" />
			{:else}
				<p class="row">Host {index + 1}</p>
			{/if}
		{/each}
		{#if button}
			<button type="button">Add a host</button>
		{/if}
	</div>
{/snippet}

{#snippet buttons()}
	<Dialog.Close>
		{#snippet child({ props })}
			<Button {...props}>{actions === 'long' ? 'Keep the current settings' : 'Cancel'}</Button>
		{/snippet}
	</Dialog.Close>
	<Button type="submit" variant="primary"
		>{actions === 'long' ? 'Save the settings for every host' : 'Save'}</Button
	>
{/snippet}

{#snippet reset()}
	<Button>Reset</Button>
{/snippet}

{#snippet note()}
	<span data-testid="note">{footerNote}</span>
{/snippet}

<Config {messages}>
	<div data-rm={duration === undefined ? '' : undefined} {dir}>
		<Dialog.Root bind:open>
			<Dialog.Content
				{size}
				{height}
				{sheetBelow}
				{closeButton}
				{side}
				{handle}
				{duration}
				autofocus={focusDialog || undefined}
				style={safeBottom ? '--palta-dialog-safe-bottom: 30px' : undefined}
				data-testid="content"
			>
				{#if !parts}
					{#if set.includes('header')}
						{@render heading()}
					{/if}
					{#if set.includes('body')}
						{@render content()}
					{/if}
					{#if set.includes('footer')}
						<div class="actions">{@render buttons()}</div>
					{/if}
				{:else if autofocus}
					<Tabs.Root value="hosts">
						<Dialog.Header>
							{@render heading()}
							<Tabs.List aria-label="Sections">
								<Tabs.Trigger value="hosts">Hosts</Tabs.Trigger>
								<Tabs.Trigger value="notes">Notes</Tabs.Trigger>
							</Tabs.List>
						</Dialog.Header>
						<Tabs.Content value="hosts">
							<Dialog.Body>
								{#if autofocus === 'disabled'}
									<!-- svelte-ignore a11y_autofocus -->
									<input aria-label="Name" autofocus disabled />
								{/if}
								{@render content()}
							</Dialog.Body>
						</Tabs.Content>
						<Tabs.Content value="notes" keepMounted>
							<Dialog.Body>
								{#if autofocus === 'hidden'}
									<!-- svelte-ignore a11y_autofocus -->
									<input aria-label="Notes" autofocus />
								{/if}
							</Dialog.Body>
						</Tabs.Content>
					</Tabs.Root>
					<Dialog.Footer>{@render buttons()}</Dialog.Footer>
				{:else if wrap}
					<form onsubmit={(event) => event.preventDefault()}>
						<Tabs.Root value="hosts">
							<Dialog.Header>
								{@render heading()}
								<Tabs.List aria-label="Sections">
									<Tabs.Trigger value="hosts">Hosts</Tabs.Trigger>
								</Tabs.List>
							</Dialog.Header>
							<Tabs.Content value="hosts">
								<Dialog.Body {label}>{@render content()}</Dialog.Body>
							</Tabs.Content>
						</Tabs.Root>
						<Dialog.Footer>{@render buttons()}</Dialog.Footer>
					</form>
				{:else if headerTabs}
					<Tabs.Root value="hosts">
						<Dialog.Header>
							{@render heading()}
							<Tabs.List aria-label="Sections">
								<Tabs.Trigger value="hosts">Hosts</Tabs.Trigger>
							</Tabs.List>
						</Dialog.Header>
						{#if set.includes('body')}
							<Dialog.Body>{@render content()}</Dialog.Body>
						{/if}
					</Tabs.Root>
					{#if set.includes('footer')}
						<Dialog.Footer>{@render buttons()}</Dialog.Footer>
					{/if}
				{:else}
					{#if set.includes('header')}
						<Dialog.Header>
							{@render heading()}
						</Dialog.Header>
					{/if}
					{#if set.includes('body')}
						<Dialog.Body {label} {focusable}>{@render content()}</Dialog.Body>
					{/if}
					{#if set.includes('footer')}
						<Dialog.Footer start={footerNote !== undefined ? note : footerStart ? reset : undefined}
							>{@render buttons()}</Dialog.Footer
						>
					{/if}
					{#if holder}
						<div data-testid="holder">
							{#if holder === 'nested'}
								<Dialog.Root open>
									<Dialog.Content>
										<Dialog.Header><Dialog.Title>Remove the host</Dialog.Title></Dialog.Header>
										<Dialog.Body>The host leaves the group.</Dialog.Body>
										<Dialog.Footer><Dialog.Close>Keep</Dialog.Close></Dialog.Footer>
									</Dialog.Content>
								</Dialog.Root>
							{/if}
						</div>
					{/if}
				{/if}
			</Dialog.Content>
		</Dialog.Root>
	</div>
</Config>

<style>
	.row {
		margin: 0;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}
</style>
