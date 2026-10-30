<!--
A sidebar after a Start field, with motion reduced. Its first row, Runs, has 140 in its badge and
"9+" in its indicator; Inbox has 3 in its badge and a dot in its indicator; Overview has neither.
-->
<script lang="ts">
	import { formatCount } from '../../format/count.js';
	import { iconHome, iconInbox, iconRuns } from '../../icons/index.js';
	import CountBadge from '../count-badge/CountBadge.svelte';
	import CountDot from '../count-badge/CountDot.svelte';
	import * as Sidebar from './index.js';

	let { open = true }: { open?: boolean } = $props();
</script>

<input aria-label="Start" />

<div data-rm="">
	<Sidebar.Root {open} breakpoint="0px" style="block-size: 360px">
		<Sidebar.Panel data-testid="panel">
			<Sidebar.Content>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#runs" icon={iconRuns}>
							Runs
							{#snippet badge()}{formatCount(140, 'en')}{/snippet}
							{#snippet indicator()}<CountBadge count={140} max={9} />{/snippet}
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#inbox" icon={iconInbox}>
							Inbox
							{#snippet badge()}{formatCount(3, 'en')}{/snippet}
							{#snippet indicator()}<CountDot />{/snippet}
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#overview" icon={iconHome}>Overview</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Content>
		</Sidebar.Panel>
		<Sidebar.Inset><Sidebar.Trigger /></Sidebar.Inset>
	</Sidebar.Root>
</div>
