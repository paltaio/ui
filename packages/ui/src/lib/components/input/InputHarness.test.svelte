<script lang="ts">
	import { iconClose, iconHide, iconSearch, iconShow } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Field from '../field/Field.svelte';
	import Kbd from '../kbd/Kbd.svelte';
	import Input from './Input.svelte';

	let {
		value = $bindable(''),
		search = $bindable(''),
		theme,
		dir = 'ltr',
		disabled = false
	}: {
		value?: string;
		search?: string;
		theme?: string;
		dir?: 'ltr' | 'rtl';
		disabled?: boolean;
	} = $props();

	let searchField: HTMLInputElement | null = $state(null);
	let shown = $state(false);
</script>

<div
	{dir}
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<div style="display: grid; grid-template-columns: 1fr auto; gap: 8px">
		<Input size="sm" placeholder="Filter hosts" aria-label="Small field" />
		<Button size="sm">Small button</Button>
	</div>
	<div style="display: grid; grid-template-columns: 1fr auto; gap: 8px">
		<Input placeholder="Filter hosts" aria-label="Medium field" bind:value />
		<Button>Medium button</Button>
	</div>
	<Field label="Group">
		{#snippet child({ props })}
			<Input {...props} value="storefront" disabled />
		{/snippet}
	</Field>
	<Field label="Host ID" description="Assigned when the host was added.">
		{#snippet child({ props })}
			<Input {...props} value="h-7f3a91c2" readonly />
		{/snippet}
	</Field>
	<Field label="Hostname" error="Use letters, digits and hyphens only.">
		{#snippet child({ props })}
			<Input {...props} value="web_01" />
		{/snippet}
	</Field>
	<Input
		bind:ref={searchField}
		bind:value={search}
		type="search"
		icon={iconSearch}
		placeholder="Search snapshots"
		aria-label="Search snapshots"
		{disabled}
	>
		{#snippet end()}
			{#if search}
				<Button
					variant="ghost"
					icon={iconClose}
					aria-label="Clear search"
					onclick={() => {
						search = '';
						searchField?.focus();
					}}
				/>
			{:else}
				<Kbd>/</Kbd>
			{/if}
		{/snippet}
	</Input>
	<Input size="sm" type="search" icon={iconSearch} value={search} aria-label="Search small">
		{#snippet end()}
			<Button size="sm" variant="ghost" icon={iconClose} aria-label="Clear small search" />
		{/snippet}
	</Input>
	<Field label="Password">
		{#snippet child({ props })}
			<Input {...props} type={shown ? 'text' : 'password'} autocomplete="new-password">
				{#snippet end()}
					<Button
						variant="ghost"
						icon={shown ? iconHide : iconShow}
						aria-label="Show password"
						aria-pressed={shown}
						onclick={() => (shown = !shown)}
					/>
				{/snippet}
			</Input>
		{/snippet}
	</Field>
	<Field label="Pairing code" description="The 6 digits shown on the device.">
		{#snippet child({ props })}
			<Input
				{...props}
				inputmode="numeric"
				autocomplete="one-time-code"
				maxlength={6}
				placeholder="000000"
			/>
		{/snippet}
	</Field>
	<Field label="Days to keep">
		{#snippet child({ props })}
			<Input {...props} type="number" min={1} value={7} />
		{/snippet}
	</Field>
	<p data-testid="value">{value}</p>
</div>
