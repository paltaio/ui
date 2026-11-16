<script lang="ts">
	import { iconServer } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Field from '../field/Field.svelte';
	import Icon from '../icon/Icon.svelte';
	import Input from '../input/Input.svelte';
	import * as Popover from '../popover/index.js';
	import type { ComboboxFilter } from './types.js';
	import * as Combobox from './index.js';

	let {
		value = $bindable(),
		inputValue = $bindable(),
		open = $bindable(false),
		onValueChange,
		onInputValueChange,
		onOpenChange,
		scene = 'regions',
		size = 'md',
		name,
		required = false,
		disabled = false,
		error,
		filter,
		duration,
		reducedMotion = false,
		theme,
		inPopover = false,
		items
	}: {
		value?: string;
		inputValue?: string;
		open?: boolean;
		onValueChange?: (value: string) => void;
		onInputValueChange?: (inputValue: string) => void;
		onOpenChange?: (open: boolean) => void;
		/**
		 * `results` renders the regions whose code starts with the text after a delay, with an Empty
		 * that says Searching meanwhile.
		 */
		scene?: 'regions' | 'results';
		size?: 'sm' | 'md';
		name?: string;
		required?: boolean;
		disabled?: boolean;
		error?: string;
		filter?: ComboboxFilter | false;
		/** Without it motion is reduced. */
		duration?: number;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		theme?: string;
		inPopover?: boolean;
		items?: { value: string; label: string }[];
	} = $props();

	const submitted: string[] = $state([]);

	const regions = [
		{ value: 'ams', label: 'Amsterdam' },
		{ value: 'fra', label: 'Frankfurt' },
		{ value: 'yul', label: 'Montreal' },
		{ value: 'nyc', label: 'New York' }
	];
	let results: typeof regions = $state([]);
	let searching = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function search(text: string) {
		onInputValueChange?.(text);
		if (scene !== 'results') return;
		clearTimeout(timer);
		searching = true;
		timer = setTimeout(() => {
			const code = text.toLowerCase();
			results = code ? regions.filter((region) => region.value.startsWith(code)) : [];
			searching = false;
		}, 50);
	}
</script>

{#snippet field()}
	<Field label="Region" description="Where the hosts run." {error} {required}>
		{#snippet child({ props })}
			<Combobox.Root
				bind:value
				bind:inputValue
				bind:open
				{onValueChange}
				onInputValueChange={search}
				{onOpenChange}
				filter={scene === 'results' ? false : filter}
				items={scene === 'results' ? regions : items}
				{name}
				{disabled}
			>
				<div style="display: flex; gap: var(--palta-space-2); align-items: center">
					<Combobox.Input {...props} {size} placeholder="Search regions" data-testid="combobox" />
					<Input {size} aria-label="Host" data-testid="input" />
					<Button {size}>Add</Button>
				</div>
				<Combobox.Content
					{duration}
					to={inPopover ? undefined : '[data-testid="stage"]'}
					data-testid="content"
				>
					{#if searching}
						<Combobox.Empty>Searching</Combobox.Empty>
					{:else if scene === 'results'}
						{#each results as region (region.value)}
							<Combobox.Item value={region.value}>{region.label}</Combobox.Item>
						{/each}
						<Combobox.Empty>No region matches.</Combobox.Empty>
					{:else}
						<Combobox.Group data-testid="europe">
							<Combobox.Label>Europe</Combobox.Label>
							<Combobox.Item value="ams">Amsterdam</Combobox.Item>
							<Combobox.Item value="dub" disabled>Dublin</Combobox.Item>
							<Combobox.Item value="fra">Frankfurt</Combobox.Item>
							<Combobox.Item value="fsn">Falkenstein</Combobox.Item>
						</Combobox.Group>
						<Combobox.Separator data-testid="separator" />
						<Combobox.Group>
							<Combobox.Label>Americas</Combobox.Label>
							<Combobox.Item value="yul" keywords={['Dorval']}>Montreal</Combobox.Item>
							<Combobox.Item value="nyc">New York</Combobox.Item>
							<Combobox.Item value="gru">São Paulo</Combobox.Item>
						</Combobox.Group>
						<Combobox.Item value="sin" detail="3 zones">
							<Icon icon={iconServer} />Singapore
						</Combobox.Item>
						<Combobox.Empty>No region matches.</Combobox.Empty>
					{/if}
				</Combobox.Content>
			</Combobox.Root>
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
		{#if inPopover}
			<Popover.Root open>
				<Popover.Trigger>Filters</Popover.Trigger>
				<Popover.Content {duration} aria-label="Filters" data-testid="popover">
					{@render field()}
				</Popover.Content>
			</Popover.Root>
		{:else}
			{@render field()}
		{/if}
		<!-- An unstyled button takes the engine's system colors, which can fail the contrast check. -->
		<button type="submit" style="color: inherit; background: none">Save</button>
	</form>
</div>

<p data-testid="submitted">{submitted.join(', ')}</p>
<p data-testid="value">{value || 'none'}</p>
<p data-testid="text">{inputValue}</p>
