<script lang="ts">
	import { Button, CopyButton, Field, Input, Kbd } from '#lib';
	import { iconClose, iconHide, iconSearch, iconShow } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let search = $state('');
	let searchField: HTMLInputElement | null = $state(null);
	let passwordShown = $state(false);
	const token = 'tok_7c41e9b2a05f4d83';
	const selectAll = (event: Event & { currentTarget: HTMLInputElement }) =>
		event.currentTarget.select();

	function focusSearch(event: KeyboardEvent) {
		const target = event.target;
		const typing =
			target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]');
		if (event.key !== '/' || typing || event.metaKey || event.ctrlKey || event.altKey) return;
		event.preventDefault();
		searchField?.focus();
	}
</script>

<svelte:window onkeydown={focusSearch} />

<ComponentPage name="Input" imports={['CopyButton', 'Field', 'Input']}>
	<Example title="Sizes">
		<div class="row">
			<Input size="sm" placeholder="Filter hosts" aria-label="Filter hosts" />
			<Button size="sm">Filter</Button>
		</div>
		<div class="row">
			<Input placeholder="Filter hosts" aria-label="Filter hosts" />
			<Button>Filter</Button>
		</div>
	</Example>

	<Example title="States">
		<div class="column">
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
		</div>
	</Example>

	<Example title="Search">
		<div class="column">
			<Input
				bind:ref={searchField}
				bind:value={search}
				type="search"
				icon={iconSearch}
				placeholder="Search snapshots"
				aria-label="Search snapshots"
				aria-keyshortcuts="/"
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
		</div>
	</Example>

	<Example title="Password">
		<div class="column">
			<Field label="Password">
				{#snippet child({ props })}
					<Input {...props} type={passwordShown ? 'text' : 'password'} autocomplete="new-password">
						{#snippet end()}
							<Button
								variant="ghost"
								icon={passwordShown ? iconHide : iconShow}
								aria-label="Show password"
								aria-pressed={passwordShown}
								onclick={() => (passwordShown = !passwordShown)}
							/>
						{/snippet}
					</Input>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Read-only value to copy">
		<div class="column">
			<Field label="Access token" description="Sends events from your build server.">
				{#snippet child({ props })}
					<Input
						{...props}
						value={token}
						readonly
						class="token"
						onfocus={selectAll}
						onclick={selectAll}
					>
						{#snippet end()}
							<CopyButton value={token} label="Copy token" />
						{/snippet}
					</Input>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Pairing code">
		<div class="column code">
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
		</div>
	</Example>
</ComponentPage>

<style>
	.row {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: var(--palta-space-2);
		inline-size: min(100%, 20rem);
	}

	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 20rem);
	}

	.column :global(.token) {
		font-family: var(--palta-font-mono);
	}

	.code :global(.palta-input) {
		inline-size: 10rem;
		font-family: var(--palta-font-mono);
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.2em;
	}
</style>
