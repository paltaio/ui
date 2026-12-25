<script lang="ts">
	import { asset } from '$app/paths';
	import { Avatar, ListRow, ListRowList, Time } from '#lib';
	import ActionsMenu from './ActionsMenu.svelte';
	import { hour, minute, now } from './data.js';
</script>

{#snippet time(ago: number)}<Time
		value={now - ago}
		relative
		exact={false}
		timeZone="UTC"
	/>{/snippet}

<div class="column">
	<ListRowList label="Screens" class="screens">
		<ListRow href="#checkout" title="Checkout test" description="Desktop browser">
			{#snippet thumbnail()}<img src={asset('screens/checkout.svg')} alt="" />{/snippet}
			{#snippet meta()}{@render time(minute)}{/snippet}
			{#snippet actions()}<ActionsMenu title="Checkout test" />{/snippet}
		</ListRow>
		<ListRow href="#sign-up" title="Sign-up on a phone" description="Android 16">
			{#snippet thumbnail()}
				<img class="phone" src={asset('screens/sign-up.svg')} alt="" />
			{/snippet}
			{#snippet meta()}{@render time(4 * minute)}{/snippet}
		</ListRow>
		<ListRow href="#export" title="Nightly export" description="Waiting for its first picture">
			{#snippet thumbnail()}{/snippet}
			{#snippet meta()}{@render time(9 * minute)}{/snippet}
		</ListRow>
		<ListRow
			href="#prices"
			title="Price check in every region"
			description="Compares the price of each plan across every region and currency"
			selected
		>
			{#snippet thumbnail()}<img src={asset('screens/prices.svg')} alt="" />{/snippet}
			{#snippet meta()}{@render time(2 * hour)}{/snippet}
		</ListRow>
	</ListRowList>

	<ListRowList label="People">
		<ListRow href="#ana" title="Ana Torres" description="See you at the station at nine" unread={3}>
			{#snippet thumbnail()}
				<Avatar name="Ana Torres" src={asset('avatar/ana.jpg')} size="lg" decorative />
			{/snippet}
			{#snippet meta()}{@render time(2 * minute)}{/snippet}
		</ListRow>
		<ListRow href="#lukas" title="Lukas Weber" description="Thanks, that works">
			{#snippet thumbnail()}<Avatar name="Lukas Weber" size="lg" decorative />{/snippet}
			{#snippet meta()}{@render time(hour)}{/snippet}
		</ListRow>
		<ListRow href="#sofia" title="Sofia Lind">
			{#snippet thumbnail()}
				<Avatar name="Sofia Lind" src={asset('avatar/sofia.jpg')} size="lg" decorative />
			{/snippet}
		</ListRow>
	</ListRowList>

	<ListRowList label="People, small rows">
		<ListRow href="#ana-small" size="sm" title="Ana Torres" description="On the train">
			{#snippet thumbnail()}
				<Avatar name="Ana Torres" src={asset('avatar/ana.jpg')} decorative />
			{/snippet}
		</ListRow>
	</ListRowList>
</div>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-5);
		inline-size: min(100%, 28rem);
	}

	.column :global(.screens) {
		--palta-list-row-thumbnail-width: 54px;
		--palta-list-row-thumbnail-height: 34px;
	}

	.phone {
		object-fit: contain;
	}
</style>
