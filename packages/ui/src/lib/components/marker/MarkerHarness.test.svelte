<!--
A marker in a column narrower than the test viewport. `transcript` puts a bubble message before it
and an empty row after it. `paint` draws the column black and sets `--palta-color-border-subtle`
to pure red, so the divider's lines can be found in a screenshot.
-->
<script lang="ts">
	import type { Direction } from '../../config/context.js';
	import { iconHistory } from '../../icons/index.js';
	import type { BadgeTone } from '../badge/types.js';
	import * as Message from '../message/index.js';
	import { Marker } from './index.js';

	let {
		theme,
		dir = 'ltr',
		surface = 'base',
		variant,
		icon = false,
		tone,
		level,
		text = 'Session resumed',
		paint = false,
		transcript = false
	}: {
		theme?: string;
		dir?: Direction;
		surface?: 'base' | 'card';
		variant?: 'note' | 'divider';
		/** Ignored by a divider. */
		icon?: boolean;
		/** Ignored by a divider. */
		tone?: BadgeTone;
		level?: 2 | 3 | 4 | 5 | 6;
		text?: string;
		paint?: boolean;
		transcript?: boolean;
	} = $props();

	let ref: HTMLDivElement | null = $state(null);
</script>

<div data-theme={theme} style:background-color={`var(--palta-color-surface-${surface})`}>
	<div
		{dir}
		data-testid="column"
		style:--palta-color-border-subtle={paint ? 'rgb(255 0 0)' : undefined}
		style:background-color={paint ? 'rgb(0 0 0)' : undefined}
		style="inline-size: 360px; padding: 16px"
	>
		{#if transcript}
			<Message.Root variant="bubble" data-testid="message">
				<Message.Body><p>The build passed.</p></Message.Body>
			</Message.Root>
		{/if}
		{#if variant === 'divider'}
			<Marker
				bind:ref
				variant="divider"
				{level}
				class="extra"
				data-testid="root"
				data-message="m-41"
			>
				{text}
			</Marker>
		{:else}
			<Marker
				bind:ref
				{variant}
				icon={icon ? iconHistory : undefined}
				{tone}
				{level}
				class="extra"
				data-testid="root"
				data-message="m-41"
			>
				{text}
			</Marker>
		{/if}
		{#if transcript}<div data-testid="after"></div>{/if}
	</div>
</div>

<p data-testid="ref">{ref?.tagName ?? ''}</p>
