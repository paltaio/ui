<script lang="ts">
	import { Button, Card, CopyButton, Field, Input, Kbd } from '#lib';
	import { iconClose, iconHide, iconSearch, iconShow } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let search = $state('');
	let searchField: HTMLInputElement | null = $state(null);
	let passwordShown = $state(false);
	let website = $state('');
	let saved = $state('');
	const token = 'tok_7c41e9b2a05f4d83';
	const selectAll = (event: Event & { currentTarget: HTMLInputElement }) =>
		event.currentTarget.select();
	// Safari puts the caret at the press after the click; a cancelled mouseup keeps the selection.
	const selectOnRelease = (event: MouseEvent & { currentTarget: HTMLInputElement }) => {
		event.preventDefault();
		event.currentTarget.select();
	};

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

{#snippet states()}
	<div class="column">
		<Field label="Display name">
			{#snippet child({ props })}
				<Input {...props} value="Nightly backup" />
			{/snippet}
		</Field>
		<Field label="Tag">
			{#snippet child({ props })}
				<Input {...props} placeholder="production" />
			{/snippet}
		</Field>
		<Field label="Host ID" description="Assigned when the host was added.">
			{#snippet child({ props })}
				<Input {...props} value="h-7f3a91c2" readonly />
			{/snippet}
		</Field>
		<Field label="Group">
			{#snippet child({ props })}
				<Input {...props} value="storefront" disabled />
			{/snippet}
		</Field>
		<Field label="Hostname" error="Use letters, digits and hyphens only.">
			{#snippet child({ props })}
				<Input {...props} value="web_01" />
			{/snippet}
		</Field>
	</div>
{/snippet}

<ComponentPage name="Input" imports={['Card', 'CopyButton', 'Field', 'Input']}>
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

	<Example title="States on each surface" align="start">
		<div class="surfaces">
			<div class="surface">
				<p class="caption">Page</p>
				{@render states()}
			</div>
			<div class="surface">
				<p class="caption">Card</p>
				<Card.Root>
					<Card.Section>{@render states()}</Card.Section>
				</Card.Root>
			</div>
			<div class="surface">
				<p class="caption">Flat card</p>
				<Card.Root variant="flat">
					<Card.Section>{@render states()}</Card.Section>
				</Card.Root>
			</div>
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
						onmouseup={selectOnRelease}
					>
						{#snippet end()}
							<CopyButton value={token} label="Copy token" />
						{/snippet}
					</Input>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Web address">
		<form
			class="column"
			novalidate
			onsubmit={(event) => {
				event.preventDefault();
				saved = website;
			}}
		>
			<Field label="Website" description="Leave out https:// if you like.">
				{#snippet child({ props })}
					<Input
						{...props}
						bind:value={website}
						type="url"
						autocomplete="url"
						placeholder="example.com"
					/>
				{/snippet}
			</Field>
			<div class="actions">
				<p class="status" role="status">{saved ? `Saved ${saved}.` : ''}</p>
				<Button type="submit" variant="primary">Save</Button>
			</div>
		</form>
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

	/* Side by side in the gallery's column, one under the other on a phone. */
	.surfaces {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		align-items: start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.surface {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-3);
		min-inline-size: 0;
	}

	.surface .column {
		inline-size: 100%;
	}

	.status {
		color: var(--palta-color-content-secondary);
	}

	.caption {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-4);
	}

	/* The submit button stays at the end, also on a row of its own. */
	.actions > :global(.palta-button) {
		margin-inline-start: auto;
	}

	.column :global(.token) {
		font-family: var(--palta-font-mono);
	}
</style>
