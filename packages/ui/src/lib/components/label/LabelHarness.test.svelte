<!--
A Start field, then: without `values`, one Label with the given props, and with `actions` a menu
of "Rename" and "Remove". With `values`, one LabelText per value, each in its own line box
`line-<index>`; with `custom`, every label renders through a snippet that shows its kind and id,
and its `href` in `data-href`.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Label, LabelText, type ComposerValue } from '../../index.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';

	let {
		values,
		custom = false,
		actions = false,
		width,
		text = 'notes.txt',
		...props
	}: Partial<Omit<ComponentProps<typeof Label>, 'actions'>> & {
		values?: ComposerValue[];
		custom?: boolean;
		actions?: boolean;
		/** The inline size of the box around the Label, in pixels. */
		width?: number;
	} = $props();
</script>

{#snippet menu()}
	<DropdownMenu.Item>Rename</DropdownMenu.Item>
	<DropdownMenu.Item>Remove</DropdownMenu.Item>
{/snippet}

<input aria-label="Start" />

<div
	style="padding: 16px; font-size: 16px; line-height: 1.5"
	style:inline-size={width && `${width}px`}
>
	{#if values}
		{#each values as value, index (index)}
			<div data-testid="line-{index}">
				{#if custom}
					<LabelText {value}>
						{#snippet label(label)}
							<b data-testid="custom" data-href={label.href ?? 'none'}>{label.kind}:{label.id}</b>
						{/snippet}
					</LabelText>
				{:else}
					<LabelText {value} />
				{/if}
			</div>
		{/each}
	{:else}
		<Label {text} {...props} actions={actions ? menu : undefined} />
	{/if}
</div>
