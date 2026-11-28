<script lang="ts">
	import * as EditableText from '../editable-text/index.js';
	import * as SortableList from './index.js';
	import type { SortableListMove } from './types.js';

	interface Entry {
		id: string;
		label: string;
	}

	const steps = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];

	let {
		items = $bindable(steps.map((label) => ({ id: label.toLowerCase(), label }))),
		onReorder,
		disabled = false,
		disabledHandles = [],
		theme,
		time,
		reducedMotion = false,
		height,
		style,
		editable = false
	}: {
		items?: Entry[];
		onReorder?: (items: Entry[], move: SortableListMove) => void;
		disabled?: boolean;
		/** The keys of the items whose handles are disabled. */
		disabledHandles?: string[];
		theme?: string;
		/** Sets the duration tokens. Without it motion is reduced. */
		time?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** Scrolls the list in a box this tall. */
		height?: string;
		/** The style attribute of the Root. */
		style?: string;
		/** Shows each label as an EditableText. */
		editable?: boolean;
	} = $props();
</script>

<input aria-label="Start" />

<div
	data-testid="frame"
	data-theme={theme}
	style:--palta-duration-moderate={time}
	style:--palta-duration-quick={time}
	style:inline-size="calc(var(--palta-space-12) * 6)"
	style:padding="var(--palta-space-2)"
	style:background-color="var(--palta-color-surface-canvas)"
	style:block-size={height}
	style:overflow-y={height && 'auto'}
>
	<div data-rm={time === undefined || reducedMotion ? '' : undefined}>
		<SortableList.Root
			label="Steps"
			bind:items
			key={(entry) => entry.id}
			{onReorder}
			{disabled}
			{style}
		>
			{#snippet item(entry, { index, dragging, move })}
				<SortableList.Handle label={entry.label} disabled={disabledHandles.includes(entry.id)} />
				{#if editable}
					<EditableText.Root value={entry.label}>
						<EditableText.Field label={`Text of ${entry.label}`} style="flex: 1" />
					</EditableText.Root>
				{:else}
					<span data-testid="label" style:flex="1">{entry.label}</span>
				{/if}
				<input
					aria-label={`Note for ${entry.label}`}
					data-index={index}
					data-dragging={dragging ? '' : undefined}
					style:inline-size="var(--palta-space-12)"
				/>
				<button type="button" onclick={() => move(0)} style="color: inherit; background: none">
					Move {entry.label} to top
				</button>
			{/snippet}
		</SortableList.Root>
	</div>
</div>

<button type="button" style="color: inherit; background: none">After</button>
