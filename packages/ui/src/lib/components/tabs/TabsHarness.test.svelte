<script lang="ts">
	import Button from '../button/Button.svelte';
	import * as Tabs from './index.js';
	import type { TabsActivation, TabsOrientation, TabsVariant } from './types.js';

	let {
		value = $bindable('files'),
		onValueChange,
		orientation,
		activation,
		variant,
		size,
		dir = 'ltr',
		duration,
		easing,
		reducedMotion = false,
		theme,
		disabled,
		button = false,
		many = false,
		stretch = false,
		keepMounted = false,
		terminalButton = false,
		width,
		height,
		textSize
	}: {
		value?: string;
		onValueChange?: (value: string) => void;
		orientation?: TabsOrientation;
		activation?: TabsActivation;
		variant?: TabsVariant;
		size?: 'sm' | 'md';
		dir?: 'ltr' | 'rtl';
		/** Without it motion is reduced. */
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		theme?: string;
		/** The value of the tab to disable. */
		disabled?: string;
		/** Renders the Terminal tab as a `Button` through `child`. */
		button?: boolean;
		/** Renders twelve host tabs in a narrow stage instead. */
		many?: boolean;
		/** Makes the tabs share the width of the list. */
		stretch?: boolean;
		/** Keeps the Terminal panel, which holds a field, in the DOM. */
		keepMounted?: boolean;
		/** Adds a button to the Terminal panel. */
		terminalButton?: boolean;
		width?: string;
		/** Bounds the root, so a vertical list taller than it scrolls. */
		height?: string;
		/** Sets the body text size the tabs use. */
		textSize?: string;
	} = $props();

	const tabs = $derived(
		many
			? Array.from({ length: 12 }, (_, index) => {
					const name = `host-${String(index + 1).padStart(2, '0')}`;
					return { value: name, label: name };
				})
			: [
					{ value: 'files', label: 'Files' },
					{ value: 'terminal', label: 'Terminal' },
					{ value: 'event log', label: 'Event log' }
				]
	);
</script>

<input aria-label="Start" />

<div
	data-testid="stage"
	data-theme={theme}
	data-rm={duration === undefined || reducedMotion ? '' : undefined}
	{dir}
	style:inline-size={width ?? (many ? 'calc(var(--palta-space-12) * 5)' : undefined)}
	style:--palta-text-body={textSize}
>
	<Tabs.Root
		bind:value
		{onValueChange}
		{orientation}
		{activation}
		data-testid="root"
		style={height === undefined ? undefined : `block-size: ${height}`}
	>
		<Tabs.List {variant} {size} {duration} {easing} aria-label="Panel">
			{#each tabs as tab (tab.value)}
				{#if button && tab.value === 'terminal'}
					<Tabs.Trigger value={tab.value}>
						{#snippet child({ props })}
							<Button {...props} variant="ghost">{tab.label}</Button>
						{/snippet}
					</Tabs.Trigger>
				{:else}
					<Tabs.Trigger
						value={tab.value}
						disabled={tab.value === disabled}
						class={stretch ? 'stretch' : undefined}
					>
						{tab.label}
					</Tabs.Trigger>
				{/if}
			{/each}
		</Tabs.List>
		{#if many}
			{#each tabs as tab (tab.value)}
				<!-- Panels of different widths, which beside a vertical list would squeeze it. -->
				<Tabs.Content value={tab.value}>
					Logs for {tab.label}{tabs.indexOf(tab) % 2 ? ' across every region, last 24 hours' : ''}
				</Tabs.Content>
			{/each}
		{:else}
			<Tabs.Content value="files" data-testid="files">
				<button type="button" class="plain">Open deploy.ts</button>
			</Tabs.Content>
			<Tabs.Content value="terminal" {keepMounted} data-testid="terminal">
				<p>Deploy finished on web-01.</p>
				{#if keepMounted}
					<input aria-label="Command" />
				{/if}
				{#if terminalButton}
					<button type="button" class="plain">Clear</button>
				{/if}
			</Tabs.Content>
			<Tabs.Content value="event log" data-testid="events">
				<p>Snapshot created for db-01.</p>
			</Tabs.Content>
		{/if}
	</Tabs.Root>
</div>

<p data-testid="state">{value}</p>
<button type="button" class="plain">After</button>

<style>
	:global(.stretch) {
		flex: 1 1 0;
	}

	/* An unstyled button takes the engine's system colors, which fail the contrast check in WebKit. */
	.plain {
		color: inherit;
		background: none;
	}
</style>
