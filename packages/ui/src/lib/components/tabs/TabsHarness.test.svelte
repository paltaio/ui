<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Config from '../../config/Config.svelte';
	import Button from '../button/Button.svelte';
	import * as Tabs from './index.js';
	import type { ButtonVariant } from '../button/context.js';
	import type { TabsActivation, TabsOrientation, TabsVariant } from './types.js';

	interface TabMarks {
		count?: number;
		max?: number;
		dot?: boolean;
		markLabel?: string;
	}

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
		textSize,
		terminals,
		files = true,
		end = true,
		endVariant = 'ghost',
		onClose,
		keep,
		choose,
		moveFocus = false,
		unhandled = false,
		closeTab,
		tabDot,
		marks,
		labels,
		locale,
		surface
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
		/**
		 * Renders this many closable terminal tabs after Files instead, keyed by value, with a "New
		 * terminal" button in `end` that adds one and selects it. A close removes the tab.
		 */
		terminals?: number;
		/** Renders the Files tab before the terminals. */
		files?: boolean;
		/** Renders the "New terminal" button. */
		end?: boolean;
		/** The variant of the "New terminal" button. */
		endVariant?: ButtonVariant;
		/** Called with the value of each close request. */
		onClose?: (value: string) => void;
		/** The value of a tab whose close is refused: it stays. */
		keep?: string;
		/** The value the harness selects itself when it closes a tab. */
		choose?: string;
		/** Focuses the After button on a close request and removes the tab on the next update. */
		moveFocus?: boolean;
		/** Leaves `onClose` off the root. */
		unhandled?: boolean;
		/** The `closeTab` message. */
		closeTab?: string;
		/** The `tabDot` message. */
		tabDot?: string;
		/** The count, dot and their words of each tab, by value. */
		marks?: Record<string, TabMarks>;
		/** Labels that replace those of the tabs with these values. */
		labels?: Record<string, string>;
		/** The `Config` locale. */
		locale?: string;
		/** The fill behind the tabs, such as a surface token. */
		surface?: string;
	} = $props();

	let count = 0;
	function terminal() {
		count += 1;
		return { value: `terminal-${count}`, label: `Terminal ${count}` };
	}
	const opened = $state(Array.from({ length: untrack(() => terminals ?? 0) }, terminal));
	let after: HTMLButtonElement | undefined = $state();

	function remove(closed: string) {
		const index = opened.findIndex((entry) => entry.value === closed);
		if (index !== -1) opened.splice(index, 1);
	}

	function close(closed: string) {
		onClose?.(closed);
		if (closed === keep) return;
		if (choose !== undefined) value = choose;
		if (moveFocus) {
			after?.focus();
			void tick().then(() => remove(closed));
		} else remove(closed);
	}

	function add() {
		const next = terminal();
		opened.push(next);
		value = next.value;
	}

	const tabs: { value: string; label: string; closable?: boolean }[] = $derived(
		terminals !== undefined
			? [
					...(files ? [{ value: 'files', label: 'Files' }] : []),
					...opened.map((entry) => ({ ...entry, closable: true }))
				]
			: many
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

{#snippet newTerminal()}
	<Button variant={endVariant} size={size ?? 'md'} onclick={add}>New terminal</Button>
{/snippet}

<input aria-label="Start" />

<div
	data-testid="stage"
	data-theme={theme}
	data-rm={duration === undefined || reducedMotion ? '' : undefined}
	{dir}
	style:inline-size={width ?? (many ? 'calc(var(--palta-space-12) * 5)' : undefined)}
	style:--palta-text-body={textSize}
	style:background-color={surface}
>
	<Config {locale} messages={{ closeTab, tabDot }}>
		<Tabs.Root
			bind:value
			{onValueChange}
			onClose={terminals === undefined || unhandled ? undefined : close}
			{orientation}
			{activation}
			data-testid="root"
			style={height === undefined ? undefined : `block-size: ${height}`}
		>
			<Tabs.List
				{variant}
				{size}
				{duration}
				{easing}
				end={terminals !== undefined && end ? newTerminal : undefined}
				aria-label="Panel"
			>
				{#each tabs as tab (tab.value)}
					{#if button && tab.value === 'terminal'}
						<Tabs.Trigger value={tab.value} {...marks?.[tab.value]}>
							{#snippet child({ props, countMark })}
								<Button {...props} variant="ghost">{tab.label}{@render countMark?.()}</Button>
							{/snippet}
						</Tabs.Trigger>
					{:else}
						<Tabs.Trigger
							value={tab.value}
							disabled={tab.value === disabled}
							closable={tab.closable}
							class={stretch ? 'stretch' : undefined}
							{...marks?.[tab.value]}
						>
							{labels?.[tab.value] ?? tab.label}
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
			{:else if terminals !== undefined}
				<Tabs.Content value="files" data-testid="files">
					<button type="button" class="plain">Open deploy.ts</button>
				</Tabs.Content>
				{#each opened as entry (entry.value)}
					<Tabs.Content value={entry.value} data-testid={entry.value}>
						<input aria-label="Command" />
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
	</Config>
</div>

<p data-testid="state">{value}</p>
<button type="button" class="plain" bind:this={after}>After</button>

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
