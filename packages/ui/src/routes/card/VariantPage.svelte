<!--
A settings page of four cards in `variant`, under a page header. In a flat page the column's inline
padding puts the cards' text on the page title's edge and leaves the rows room to reach past it.
-->
<script lang="ts">
	import { Button, Card, PageHeader, type CardVariant } from '#lib';
	import SettingsRows from './SettingsRows.svelte';

	let { variant }: { variant: CardVariant } = $props();
</script>

<div class="page" data-variant={variant}>
	<PageHeader
		title="Settings"
		heading={3}
		description="Defaults for this server and your account. Changes save as you make them."
	/>
	<div class="cards">
		<Card.Root {variant}>
			<Card.Header>
				<Card.Title level={4}>Runs</Card.Title>
				<Card.Description>Time limit, retries and what happens to failed runs.</Card.Description>
			</Card.Header>
			<Card.Section padding="none"><SettingsRows group="runs" /></Card.Section>
		</Card.Root>
		<Card.Root {variant}>
			<Card.Header><Card.Title level={4}>Notifications</Card.Title></Card.Header>
			<Card.Section padding="none"><SettingsRows group="notifications" /></Card.Section>
		</Card.Root>
		<Card.Root {variant}>
			<Card.Header>
				<Card.Title level={4}>Server</Card.Title>
				{#snippet actions()}
					<Button size="sm" aria-label="Edit server">Edit</Button>
				{/snippet}
			</Card.Header>
			<Card.Section padding="none"><SettingsRows group="server" /></Card.Section>
		</Card.Root>
		<Card.Root {variant}>
			<Card.Header><Card.Title level={4}>Account</Card.Title></Card.Header>
			<Card.Section padding="none"><SettingsRows group="account" /></Card.Section>
		</Card.Root>
	</div>
</div>

<style>
	.page {
		--palta-page-header-inset: var(--palta-space-4);

		display: flex;
		flex-direction: column;
		gap: var(--palta-space-4);
		inline-size: 100%;
		max-inline-size: 40rem;
	}

	.cards {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-8);
	}

	.page[data-variant='flat'] > .cards {
		padding-inline: var(--palta-space-4);
	}
</style>
