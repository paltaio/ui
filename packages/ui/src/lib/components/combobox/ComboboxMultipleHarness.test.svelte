<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Button from '../button/Button.svelte';
	import Field from '../field/Field.svelte';
	import * as Combobox from './index.js';

	let {
		value = $bindable([]),
		onValueChange,
		onInputValueChange,
		onOpenChange,
		size = 'md',
		disabled = false,
		required = false,
		error,
		withItems = false,
		disabledValue,
		unlabelled,
		inDialog = false,
		inputShown = true,
		width = '24rem',
		dir,
		configDir,
		theme
	}: {
		value?: string[];
		onValueChange?: (value: string[]) => void;
		onInputValueChange?: (inputValue: string) => void;
		onOpenChange?: (open: boolean) => void;
		size?: 'sm' | 'md';
		disabled?: boolean;
		required?: boolean;
		error?: string;
		/** Gives the root the airports as `items`. */
		withItems?: boolean;
		/** The code of an airport whose item is disabled. */
		disabledValue?: string;
		/** The code of an airport whose label is empty, in `items` and on its item. */
		unlabelled?: string;
		/** Renders the stage as a modal `<dialog>`, opened with `showModal()`. */
		inDialog?: boolean;
		/** Renders `Combobox.Input`; false unmounts it while the root stays. */
		inputShown?: boolean;
		/** The width of the stage, which holds the field and the Add button. */
		width?: string;
		/** Sets `dir` on the root and the stage. */
		dir?: Direction;
		/** Sets the `Config` direction and the stage's `dir`; the root gets no `dir`. */
		configDir?: Direction;
		theme?: string;
	} = $props();

	const named = [
		{ value: 'AKL', label: 'Auckland' },
		{ value: 'BOG', label: 'Bogotá' },
		{ value: 'CUN', label: 'Cancún' },
		{ value: 'ORD', label: "Chicago O'Hare" },
		{ value: 'DUS', label: 'Düsseldorf' },
		{ value: 'IST', label: 'Istanbul' },
		{ value: 'KRK', label: 'Kraków' },
		{ value: 'LIS', label: 'Lisbon' },
		{ value: 'MAD', label: 'Madrid' },
		{ value: 'AGP', label: 'Málaga' },
		{ value: 'MDE', label: 'Medellín' },
		{ value: 'MEX', label: 'Mexico City' },
		{ value: 'YUL', label: 'Montréal' },
		{ value: 'NBO', label: 'Nairobi' },
		{ value: 'KEF', label: 'Reykjavík' },
		{ value: 'SCQ', label: 'Santiago de Compostela Rosalía de Castro' },
		{ value: 'GRU', label: 'São Paulo Guarulhos' },
		{ value: 'ICN', label: 'Seoul Incheon' },
		{ value: 'SIN', label: 'Singapore' },
		{ value: 'SYD', label: 'Sydney' },
		{ value: 'HND', label: 'Tokyo Haneda' },
		{ value: 'NRT', label: 'Tokyo Narita' },
		{ value: 'YYZ', label: 'Toronto Pearson' },
		{ value: 'ZRH', label: 'Zürich' }
	];
	const airports = $derived(
		named.map((airport) => (airport.value === unlabelled ? { ...airport, label: '' } : airport))
	);
	const items = $derived(withItems ? airports : undefined);
	/** Where the list renders, so it takes the theme of the stage. */
	const stage = '[data-testid="stage"]';

	function showModal(node: HTMLElement) {
		if (node instanceof HTMLDialogElement) node.showModal();
	}
</script>

<Config dir={configDir}>
	<input aria-label="Start" />

	<svelte:element
		this={inDialog ? 'dialog' : 'div'}
		{@attach showModal}
		aria-label={inDialog ? 'Route' : undefined}
		data-testid="stage"
		data-rm
		data-theme={theme}
		dir={dir ?? configDir}
		style:inline-size={width}
	>
		<Field label="Stops" description="In travel order." {error} {required}>
			{#snippet child({ props })}
				<Combobox.Root
					multiple
					bind:value
					{onValueChange}
					{onInputValueChange}
					{onOpenChange}
					{items}
					{disabled}
					{dir}
				>
					<div style="display: flex; gap: var(--palta-space-2); align-items: flex-start">
						{#if inputShown}
							<Combobox.Input {...props} {size} placeholder="Add a stop" />
						{/if}
						<Button {size}>Add</Button>
					</div>
					<Combobox.Content to={stage} data-testid="content">
						{#each airports as airport (airport.value)}
							<Combobox.Item
								value={airport.value}
								label={airport.label}
								disabled={airport.value === disabledValue}
							>
								{airport.label}
							</Combobox.Item>
						{/each}
						<Combobox.Empty>No airport matches.</Combobox.Empty>
					</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
	</svelte:element>

	<p data-testid="value">{value.join(', ') || 'none'}</p>
</Config>
