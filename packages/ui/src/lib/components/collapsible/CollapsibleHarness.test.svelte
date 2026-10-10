<script lang="ts">
	import type { MouseEventHandler } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import * as Collapsible from './index.js';

	let {
		open = $bindable(false),
		onOpenChange,
		disabled = false,
		hiddenUntilFound = true,
		button = false,
		list = false,
		panelDuration,
		duration,
		easing,
		reducedMotion = false,
		triggerClick,
		loading = false
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		disabled?: boolean;
		hiddenUntilFound?: boolean;
		button?: boolean;
		/** Ends the content with a list that keeps its default margins. */
		list?: boolean;
		/** Sets the panel duration token. Without it or `duration` motion is reduced. */
		panelDuration?: string;
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** The `onclick` of the default trigger. */
		triggerClick?: MouseEventHandler<HTMLButtonElement>;
		/** Makes the `Button` trigger loading. */
		loading?: boolean;
	} = $props();
</script>

<input aria-label="Start" />

<div
	data-rm={(panelDuration === undefined && duration === undefined) || reducedMotion
		? ''
		: undefined}
	style:--palta-duration-panel={panelDuration}
>
	<Collapsible.Root bind:open {onOpenChange} {disabled} data-testid="root">
		{#if button}
			<Collapsible.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconDown} {loading}>Retention</Button>
				{/snippet}
			</Collapsible.Trigger>
		{:else}
			<Collapsible.Trigger onclick={triggerClick}>Retention</Collapsible.Trigger>
		{/if}
		<Collapsible.Content {hiddenUntilFound} {duration} {easing} data-testid="content">
			<p>Daily snapshots are kept for 30 days.</p>
			<p>Weekly snapshots are kept for 12 weeks.</p>
			<!-- An unstyled button takes the engine's system colors. In a dark color scheme WebKit pairs
			white text with a light gray face, which fails the contrast check. -->
			<button type="button" style="color: inherit; background: none">Change retention</button>
			{#if list}
				<ul>
					<li>Daily</li>
					<li>Weekly</li>
				</ul>
			{/if}
		</Collapsible.Content>
	</Collapsible.Root>
</div>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
<button type="button" style="color: inherit; background: none">After</button>
