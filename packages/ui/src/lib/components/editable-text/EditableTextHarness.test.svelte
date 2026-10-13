<!--
A row with an EditableText field named Name, an Edit/Done trigger and a Cancel button, the value,
and an Outside button after the row. `second` adds a second row named Second. The buttons line up
with the first line of the field, and Cancel keeps its place while not editing.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Button from '../button/Button.svelte';
	import * as EditableText from './index.js';

	type Props = Omit<ComponentProps<typeof EditableText.Root>, 'children'> &
		Omit<ComponentProps<typeof EditableText.Field>, 'label'> & {
			/** Renders the Edit/Done trigger. */
			trigger?: boolean;
			/** Renders a Cancel button, hidden while not editing. */
			cancel?: boolean;
			/** Renders the Outside button. */
			outside?: boolean;
			/** Renders a second row. */
			second?: boolean;
			secondEditOn?: ComponentProps<typeof EditableText.Field>['editOn'];
			onSecondEditingChange?: (editing: boolean) => void;
			theme?: string;
			/** Sets the panel duration. Without it, motion is reduced. */
			panelDuration?: string;
			reducedMotion?: boolean;
			width?: string;
			/** Sizes the row to its content. */
			fit?: boolean;
			/** A CSS `font` shorthand for the row. */
			font?: string;
		};

	let {
		value = $bindable('web-01'),
		editing = $bindable(false),
		onEditingChange,
		onCommit,
		onCancel,
		disabled,
		trigger = true,
		cancel = false,
		outside = true,
		second = false,
		secondEditOn,
		onSecondEditingChange,
		theme,
		panelDuration,
		reducedMotion = false,
		width = '320px',
		fit = false,
		font,
		...field
	}: Props = $props();

	let secondValue = $state('web-02');
	let secondEditing = $state(false);
</script>

<div
	data-theme={theme}
	data-rm={panelDuration === undefined || reducedMotion ? '' : undefined}
	style:--palta-duration-panel={panelDuration}
	style:inline-size={width}
	style:padding="16px"
	style:background-color="var(--palta-color-surface-card)"
>
	<div data-testid="row" class="row" style:inline-size={fit ? 'fit-content' : undefined} style:font>
		<EditableText.Root bind:value bind:editing {onEditingChange} {onCommit} {onCancel} {disabled}>
			<EditableText.Field label="Name" style="flex: 1" {...field} />
			{#if cancel}
				<EditableText.Cancel>
					{#snippet child({ props })}
						<Button {...props} size="sm" variant="ghost" class={[!editing && 'idle']}>
							Cancel
						</Button>
					{/snippet}
				</EditableText.Cancel>
			{/if}
			{#if trigger}
				<EditableText.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							style="inline-size: 4rem"
							data-testid="trigger"
						>
							{editing ? 'Done' : 'Edit'}
						</Button>
					{/snippet}
				</EditableText.Trigger>
			{/if}
		</EditableText.Root>
	</div>
	{#if second}
		<div class="row">
			<EditableText.Root
				bind:value={secondValue}
				bind:editing={secondEditing}
				onEditingChange={onSecondEditingChange}
			>
				<EditableText.Field label="Second" style="flex: 1" editOn={secondEditOn} />
				<EditableText.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" variant="ghost">
							{secondEditing ? 'Done second' : 'Edit second'}
						</Button>
					{/snippet}
				</EditableText.Trigger>
			</EditableText.Root>
		</div>
	{/if}
	<p data-testid="value">{value}</p>
	{#if outside}
		<Button size="sm" variant="ghost">Outside</Button>
	{/if}
</div>

<style>
	.row {
		display: flex;
		align-items: flex-start;
		gap: 24px;
	}

	.row > :global(.palta-button) {
		margin-block-start: calc((var(--palta-control-md) - var(--palta-control-sm)) / 2);
	}

	.row > :global(.idle) {
		visibility: hidden;
	}
</style>
