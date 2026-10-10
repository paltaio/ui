<script lang="ts">
	import { iconServer } from '../../icons/index.js';
	import type { Direction } from '../../config/context.js';
	import Button from '../button/Button.svelte';
	import * as Dialog from '../dialog/index.js';
	import Field from '../field/Field.svelte';
	import Icon from '../icon/Icon.svelte';
	import Input from '../input/Input.svelte';
	import * as Select from './index.js';

	let {
		value = $bindable(),
		open = $bindable(false),
		onValueChange,
		onOpenChange,
		scene = 'regions',
		variant,
		size = 'md',
		name,
		required = false,
		disabled = false,
		error,
		duration,
		reducedMotion = false,
		theme,
		inDialog = false,
		items,
		dir
	}: {
		value?: string;
		open?: boolean;
		onValueChange?: (value: string) => void;
		onOpenChange?: (open: boolean) => void;
		/** `long` lists 60 sizes instead of the regions. */
		scene?: 'regions' | 'long';
		variant?: 'soft' | 'ghost';
		size?: 'sm' | 'md';
		name?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		/** Without it motion is reduced. */
		duration?: number;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		theme?: string;
		inDialog?: boolean;
		items?: { value: string; label: string }[];
		dir?: Direction;
	} = $props();

	const submitted: string[] = $state([]);

	const sizes = Array.from({ length: 60 }, (_, index) => String(index + 1).padStart(2, '0'));
</script>

{#snippet field()}
	<Field label="Region" description="Where the hosts run." {error} {required}>
		{#snippet child({ props })}
			<Select.Root
				bind:value
				bind:open
				{onValueChange}
				{onOpenChange}
				{name}
				{disabled}
				{items}
				{dir}
			>
				<div style="display: flex; gap: var(--palta-space-2); align-items: center">
					<Select.Trigger
						{...props}
						{variant}
						{size}
						placeholder="Pick a region"
						data-testid="trigger"
					/>
					<Input {size} aria-label="Host" data-testid="input" />
					<Button {size}>Add</Button>
				</div>
				<Select.Content
					{duration}
					to={inDialog ? undefined : '[data-testid="stage"]'}
					data-testid="content"
				>
					{#if scene === 'long'}
						{#each sizes as entry (entry)}
							<Select.Item value={`size-${entry}`}>Size {entry}</Select.Item>
						{/each}
					{:else}
						<Select.Group>
							<Select.Label>Europe</Select.Label>
							<Select.Item value="ams">Amsterdam</Select.Item>
							<Select.Item value="dub" disabled>Dublin</Select.Item>
							<Select.Item value="fra">Frankfurt</Select.Item>
							<Select.Item value="fsn">Falkenstein</Select.Item>
						</Select.Group>
						<Select.Separator />
						<Select.Group>
							<Select.Label>Americas</Select.Label>
							<Select.Item value="yul">Montreal</Select.Item>
							<Select.Item value="nyc">New York</Select.Item>
							<Select.Item value="gru">São Paulo</Select.Item>
						</Select.Group>
						<Select.Item value="sin" detail="3 zones">
							<Icon icon={iconServer} />Singapore
						</Select.Item>
					{/if}
				</Select.Content>
			</Select.Root>
		{/snippet}
	</Field>
{/snippet}

<input aria-label="Start" />

<div
	data-testid="stage"
	data-rm={duration === undefined || reducedMotion ? '' : undefined}
	data-theme={theme}
	style:padding-inline="var(--palta-space-12)"
>
	<form
		data-testid="form"
		onsubmit={(event) => {
			event.preventDefault();
			submitted.push(String(new FormData(event.currentTarget).get('region') ?? 'none'));
		}}
	>
		{#if inDialog}
			<Dialog.Root open>
				<Dialog.Content data-testid="dialog">
					<Dialog.Title>New host</Dialog.Title>
					{@render field()}
				</Dialog.Content>
			</Dialog.Root>
		{:else}
			{@render field()}
		{/if}
		<!-- An unstyled button takes the engine's system colors, which can fail the contrast check. -->
		<button type="submit" style="color: inherit; background: none">Save</button>
	</form>
</div>

<p data-testid="submitted">{submitted.join(', ')}</p>
<p data-testid="value">{value ?? 'none'}</p>
