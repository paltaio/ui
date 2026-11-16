<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Button from '../button/Button.svelte';
	import * as Dialog from '../dialog/index.js';
	import Input from '../input/Input.svelte';
	import * as Popover from '../popover/index.js';
	import Prose from '../prose/Prose.svelte';
	import * as HoverCard from './index.js';

	let {
		onOpenChange,
		scene = 'page',
		dir = 'ltr',
		theme,
		to,
		button = false,
		preventClick = false,
		underline,
		describedby,
		mounted = true,
		typeset = false
	}: {
		/** Reports the opens and closes of both cards. */
		onOpenChange?: (open: boolean) => void;
		/** `dialog` puts both cards in an open Dialog. */
		scene?: 'page' | 'dialog';
		dir?: Direction;
		theme?: string;
		/** The `to` of both cards; without it they render at the end of the body or the dialog. */
		to?: string;
		/** Renders the quota trigger as a `Button` through `child`. */
		button?: boolean;
		/** Gives the `Button` trigger a click handler that calls `preventDefault()`. */
		preventClick?: boolean;
		/** The `underline` of the quota trigger. */
		underline?: boolean;
		/** The `aria-describedby` of the quota trigger. */
		describedby?: string;
		/** Renders the quota trigger and its card. */
		mounted?: boolean;
		/** Sets letter and word spacing, case, shadow and indent on the text around the triggers. */
		typeset?: boolean;
	} = $props();

	let quota: HTMLElement | null = $state(null);
</script>

{#snippet cards()}
	<p
		data-testid="text"
		style={typeset
			? 'letter-spacing: 0.1em; word-spacing: 4px; text-transform: uppercase; text-shadow: 1px 1px red; text-indent: 10px'
			: undefined}
	>
		The
		<HoverCard.Root {onOpenChange}>
			<HoverCard.Trigger>config file</HoverCard.Trigger>
			<HoverCard.Content aria-label="Config file" width="wide" {to} data-testid="config-card">
				<Prose size="small">
					<p>
						It sets the limits of each project.
						<a href="#reference">Reference</a>
					</p>
				</Prose>
				<Popover.Root>
					<Popover.Trigger>Options</Popover.Trigger>
					<Popover.Content aria-label="Options" data-testid="popover">
						<p>Pick what to show.</p>
						<Input aria-label="Filter" />
					</Popover.Content>
				</Popover.Root>
			</HoverCard.Content>
		</HoverCard.Root>
		sets the
		{#if mounted}
			<HoverCard.Root {onOpenChange}>
				{#if button}
					<HoverCard.Trigger bind:ref={quota}>
						{#snippet child({ props })}
							<Button
								{...props}
								onclick={preventClick ? (event: MouseEvent) => event.preventDefault() : undefined}
								>quota</Button
							>
						{/snippet}
					</HoverCard.Trigger>
				{:else}
					<HoverCard.Trigger bind:ref={quota} {underline} aria-describedby={describedby}
						>quota</HoverCard.Trigger
					>
				{/if}
				<HoverCard.Content aria-label="Quota" {to} data-testid="quota-card">
					Up to 5 GB per project.
				</HoverCard.Content>
			</HoverCard.Root>
		{/if}
	</p>
{/snippet}

<input aria-label="Start" />
<p data-testid="outside">Nothing to press here.</p>
<span id="quota-note" hidden>Counted daily.</span>

<Config {dir}>
	<div data-testid="stage" data-theme={theme} {dir} style:padding-inline="var(--palta-space-12)">
		{#if scene === 'dialog'}
			<Dialog.Root open>
				<Dialog.Content data-testid="dialog">
					<Dialog.Title>Limits</Dialog.Title>
					{@render cards()}
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} autofocus>Done</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Content>
			</Dialog.Root>
		{:else}
			{@render cards()}
		{/if}
		<button type="button" style="color: inherit; background: none" onclick={() => quota?.focus()}>
			Focus quota
		</button>
	</div>
</Config>
