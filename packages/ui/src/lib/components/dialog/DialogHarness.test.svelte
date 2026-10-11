<script lang="ts">
	import { iconClose } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Spinner from '../spinner/Spinner.svelte';
	import * as Tooltip from '../tooltip/index.js';
	import * as Dialog from './index.js';
	import type {
		DialogEscapeKeydownBehavior,
		DialogInteractOutsideBehavior,
		DialogSide
	} from './types.js';

	let {
		open = $bindable(false),
		onOpenChange,
		hold = false,
		title = true,
		description = true,
		controls = true,
		button = false,
		inactive,
		side,
		swipe,
		handle,
		list = false,
		interactOutsideBehavior,
		escapeKeydownBehavior,
		duration,
		easing,
		reducedMotion = false,
		nested = false,
		busy = false,
		theme,
		dir,
		tall = false
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		/** Sets `open` back to true whenever the dialog closes, which keeps it open. */
		hold?: boolean;
		title?: boolean;
		description?: boolean;
		/** Renders the field and the close button. */
		controls?: boolean;
		/** Renders the trigger and the close button as `Button`s through `child`. */
		button?: boolean;
		/** Makes the `Button` trigger loading or disabled. */
		inactive?: 'loading' | 'disabled';
		side?: DialogSide;
		swipe?: boolean | undefined;
		handle?: boolean | undefined;
		/** Puts a list that scrolls inside the dialog. */
		list?: boolean;
		interactOutsideBehavior?: DialogInteractOutsideBehavior;
		escapeKeydownBehavior?: DialogEscapeKeydownBehavior;
		/** Without it motion is reduced. */
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** Puts a second dialog inside the first. */
		nested?: boolean;
		/** Puts a spinner, which animates without end, inside the dialog. */
		busy?: boolean;
		theme?: string;
		dir?: 'ltr' | 'rtl';
		/** Makes the page taller than the viewport. */
		tall?: boolean;
	} = $props();
</script>

<input aria-label="Start" />

<div
	data-testid="page"
	data-rm={duration === undefined || reducedMotion ? '' : undefined}
	data-theme={theme}
	{dir}
	style:block-size={tall ? '300vh' : undefined}
>
	<Dialog.Root
		bind:open
		onOpenChange={(value) => {
			onOpenChange?.(value);
			if (hold && !value) open = true;
		}}
	>
		{#if button}
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} loading={inactive === 'loading'} disabled={inactive === 'disabled'}
						>Rename</Button
					>
				{/snippet}
			</Dialog.Trigger>
		{:else}
			<!-- An unstyled button takes the engine's system colors. In a dark color scheme WebKit pairs
			white text with a light gray face, which fails the contrast check. -->
			<Dialog.Trigger style="color: inherit; background: none">Rename</Dialog.Trigger>
		{/if}
		<Dialog.Content
			{side}
			{swipe}
			{handle}
			{interactOutsideBehavior}
			{escapeKeydownBehavior}
			{duration}
			{easing}
			data-testid="content"
		>
			{#if title}
				<Dialog.Title>Rename the snapshot</Dialog.Title>
			{/if}
			{#if description}
				<Dialog.Description>The new name shows in the list right away.</Dialog.Description>
			{/if}
			{#if controls}
				<label>
					Name
					<input name="name" value="nightly" style="color: inherit; background: none" />
				</label>
				{#if button}
					<Tooltip.Root delayDuration={0}>
						<Tooltip.Trigger>
							{#snippet child({ props: tooltip })}
								<Dialog.Close>
									{#snippet child({ props })}
										<Button {...tooltip} {...props} icon={iconClose} aria-label="Close" />
									{/snippet}
								</Dialog.Close>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content>Close the dialog</Tooltip.Content>
					</Tooltip.Root>
				{:else}
					<Dialog.Close style="color: inherit; background: none">Close</Dialog.Close>
				{/if}
			{/if}
			{#if list}
				<ul data-testid="list" style="max-block-size: 6rem; margin: 0; overflow-y: auto">
					{#each { length: 20 }, index (index)}
						<li>Snapshot {index + 1}</li>
					{/each}
				</ul>
			{/if}
			{#if busy}
				<Spinner />
			{/if}
			{#if nested}
				<Dialog.Root>
					<Dialog.Trigger style="color: inherit; background: none">Details</Dialog.Trigger>
					<Dialog.Content data-testid="inner">
						<Dialog.Title>Snapshot details</Dialog.Title>
						<Dialog.Close style="color: inherit; background: none">Done</Dialog.Close>
					</Dialog.Content>
				</Dialog.Root>
			{/if}
		</Dialog.Content>
	</Dialog.Root>
</div>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
