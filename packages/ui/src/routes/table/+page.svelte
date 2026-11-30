<script lang="ts">
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import AdminPage from './AdminPage.svelte';
	import Backups from './Backups.svelte';
	import BulkActions from './BulkActions.svelte';
	import Events from './Events.svelte';
	import ExpandingRows from './ExpandingRows.svelte';
	import FilteredHosts from './FilteredHosts.svelte';
	import FitContent from './FitContent.svelte';
	import FramedParents from './FramedParents.svelte';
	import Groups from './Groups.svelte';
	import HostSheet from './HostSheet.svelte';
	import { hosts as initialHosts } from './hosts.js';
	import LinksExample from './LinksExample.svelte';
	import LongValues from './LongValues.svelte';
	import NarrowHosts from './NarrowHosts.svelte';
	import Overview from './Overview.svelte';
	import RegionHosts from './RegionHosts.svelte';
	import SortedHosts from './SortedHosts.svelte';
	import StackedAdded from './StackedAdded.svelte';
	import StackedHosts from './StackedHosts.svelte';
	import StickyFleet from './StickyFleet.svelte';
	import TwoLineRows from './TwoLineRows.svelte';
	import ViewportHeader from './ViewportHeader.svelte';

	let hosts = $state.raw(initialHosts);
</script>

<ComponentPage name="Table" imports={['Checkbox', 'DropdownMenu', 'StatusBadge', 'Table']}>
	<Example title="Card, on an overview page">
		<Overview />
	</Example>

	<Example title="Plain, on an admin page">
		<AdminPage />
	</Example>

	<Example title="Plain, in a side sheet">
		<HostSheet />
	</Example>

	<Example title="Compact, with a caption, for an event log">
		<div class="logs">
			<Events variant="plain" label="Events" />
			<Events variant="card" label="Events in a card" />
		</div>
	</Example>

	<Example title="Sorting, selection, and row menus">
		<SortedHosts
			{hosts}
			onremove={(names) => (hosts = hosts.filter((host) => !names.includes(host.name)))}
		/>
	</Example>

	<Example title="Compact">
		<Backups />
	</Example>

	<Example title="Sticky header">
		<StickyFleet />
	</Example>

	<Example title="Empty">
		<FilteredHosts {hosts} />
	</Example>

	<Example title="Narrow container">
		<NarrowHosts {hosts} />
	</Example>

	<Example title="Links in cells">
		<LinksExample />
	</Example>

	<Example title="Stacked below 600px">
		<div class="stacked">
			<StackedHosts label="Card, full width" />
			<div class="columns">
				<div class="narrow-column">
					<StackedHosts label="Card, in a 360px column" />
				</div>
				<div class="narrow-column">
					<StackedHosts label="Plain, in a 360px column" variant="plain" />
				</div>
			</div>
		</div>
	</Example>

	<Example title="Fit to content">
		<FitContent />
	</Example>

	<Example title="Long values">
		<LongValues />
	</Example>

	<Example title="Expanding rows">
		<ExpandingRows />
	</Example>

	<Example title="Groups">
		<Groups />
	</Example>

	<Example title="Bulk actions">
		<BulkActions />
	</Example>

	<Example title="Two-line rows">
		<TwoLineRows />
	</Example>

	<Example title="One row and empty">
		<div class="pair">
			<RegionHosts region="us-west" />
			<RegionHosts region="sa-east" />
		</div>
	</Example>

	<Example title="Header that sticks under the page header">
		<ViewportHeader />
	</Example>

	<Example title="Rows added to a stacked table">
		<div class="stacked">
			<StackedAdded label="Hosts" />
			<div class="narrow-column">
				<StackedAdded label="Hosts in a side column" />
			</div>
		</div>
	</Example>

	<Example title="In a framed parent">
		<FramedParents />
	</Example>
</ComponentPage>

<style>
	/*
	 * The plain log reaches 12px past its text into the space around it, so 24px between the two
	 * logs keeps its tiles clear of the card's edge.
	 */
	.logs {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.logs > :global(*) {
		flex: 1 1 20rem;
		max-inline-size: 40rem;
	}

	/* The same table at full width, then in 360px columns under it. */
	.stacked {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.columns {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-6);
	}

	.narrow-column {
		inline-size: min(100%, 360px);
	}

	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: var(--palta-space-6);
		inline-size: 100%;
	}
</style>
