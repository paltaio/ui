<script lang="ts">
	import { iconEntry, iconFiles, iconMore } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import * as Tree from './index.js';
	import type { TreeDensity } from './types.js';

	interface Entry {
		value: string;
		label: string;
		children?: Entry[];
		disabled?: boolean;
	}

	let {
		selected = $bindable(),
		expanded = $bindable([]),
		onSelectedChange,
		onExpandedChange,
		density,
		guides = false,
		theme,
		dir,
		remote,
		remoteLoading = false,
		remoteHasChildren = true,
		remoteEmpty = false,
		remoteError = false,
		onRetry,
		actions = false,
		loadingLink,
		reverse = false,
		panelDuration,
		reducedMotion = false,
		without,
		removable = false,
		height
	}: {
		selected?: string;
		expanded?: string[];
		onSelectedChange?: (value: string) => void;
		onExpandedChange?: (expanded: string[]) => void;
		density?: TreeDensity;
		guides?: boolean;
		theme?: string;
		dir?: 'ltr' | 'rtl';
		/** The children of the lazy `remote` folder, once loaded. */
		remote?: Entry[];
		remoteLoading?: boolean;
		remoteHasChildren?: boolean;
		/** Gives `remote` an `empty` message. */
		remoteEmpty?: boolean;
		/** Gives `remote` an `error` message with a Retry button that calls `onRetry`. */
		remoteError?: boolean;
		onRetry?: () => void;
		/** Adds an actions button to the end of each folder and file row. */
		actions?: boolean;
		/** Adds a loading link Button to the end of the row with this value. */
		loadingLink?: string;
		/** Reverses the children of `src`. */
		reverse?: boolean;
		/** Sets the panel duration token. Without it motion is reduced. */
		panelDuration?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** Leaves out the entry with this value. */
		without?: string;
		/** A click on the actions button of a row removes the row. */
		removable?: boolean;
		/** Scrolls the tree in a box this tall. */
		height?: string;
	} = $props();

	let removed: string | undefined = $state();
	const shown = (entry: Entry) => entry.value !== without && entry.value !== removed;

	const src: Entry[] = [
		{ value: 'src/lib', label: 'lib', children: [{ value: 'src/lib/index', label: 'index.ts' }] },
		{ value: 'src/app', label: 'app.ts' },
		{
			value: 'src/assets',
			label: 'assets',
			children: [{ value: 'src/assets/logo', label: 'logo.svg' }]
		}
	];

	const entries: Entry[] = $derived([
		{
			value: 'docs',
			label: 'docs',
			children: [
				{ value: 'docs/guide', label: 'guide.md' },
				{ value: 'docs/api', label: 'api.md' }
			]
		},
		{ value: 'src', label: 'src', children: reverse ? [...src].reverse() : src },
		{ value: 'editions', label: 'Éditions' },
		{ value: 'archive', label: 'archive', disabled: true }
	]);
</script>

{#snippet node(entry: Entry)}
	<Tree.Item value={entry.value} label={entry.label} disabled={entry.disabled}>
		{#snippet row()}
			<Icon icon={entry.children ? iconFiles : iconEntry} />
			<span class="palta-tree-label">{entry.label}</span>
			{#if actions}
				<button
					type="button"
					aria-label={`Actions for ${entry.label}`}
					onclick={() => {
						if (removable) removed = entry.value;
					}}
					style="margin-inline-start: auto; color: inherit; background: none"
				>
					<Icon icon={iconMore} />
				</button>
			{/if}
			{#if loadingLink === entry.value}
				<Button size="sm" variant="ghost" href="#" loading aria-label={`Open ${entry.label}`}>
					Open
				</Button>
			{/if}
		{/snippet}
		{#snippet items()}
			{#each (entry.children ?? []).filter(shown) as child (child.value)}
				{@render node(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet emptyFolder()}
	Empty folder
{/snippet}

{#snippet failure()}
	Could not list remote.
	<button type="button" onclick={onRetry} style="color: inherit; background: none">Retry</button>
{/snippet}

<input aria-label="Start" />

<div
	data-testid="scroll"
	data-theme={theme}
	{dir}
	style:--palta-duration-panel={panelDuration}
	style:inline-size="calc(var(--palta-space-12) * 6)"
	style:padding="var(--palta-space-2)"
	style:background-color="var(--palta-color-surface-canvas)"
	style:block-size={height}
	style:overflow-y={height && 'auto'}
>
	<div data-rm={panelDuration === undefined || reducedMotion ? '' : undefined}>
		<Tree.Root
			label="Files"
			bind:selected
			bind:expanded
			{onSelectedChange}
			{onExpandedChange}
			{density}
			{guides}
		>
			{#each entries.filter(shown) as entry (entry.value)}
				{@render node(entry)}
			{/each}
			<Tree.Item
				value="remote"
				hasChildren={remoteHasChildren}
				loading={remoteLoading}
				empty={remoteEmpty ? emptyFolder : undefined}
				error={remoteError ? failure : undefined}
			>
				{#snippet row()}
					<Icon icon={iconFiles} />
					remote
				{/snippet}
				{#snippet items()}
					{#each remote ?? [] as entry (entry.value)}
						{@render node(entry)}
					{/each}
				{/snippet}
			</Tree.Item>
			<Tree.Item value="readme">README.md</Tree.Item>
		</Tree.Root>
	</div>
</div>

<p data-testid="state">{selected ?? 'none'} | {expanded.join(',')}</p>
<button type="button" style="color: inherit; background: none">After</button>
