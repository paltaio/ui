<!--
Two-line rows with each kind of leading mark, after a plain Home row: a status icon, a
`ListRowContent` icon, the row's own icon, a second status icon, and an avatar in the footer.
`size` is the size of every `ListRowContent`. With `duration` the panel animates over that many
milliseconds; without it the panel switches at once.
-->
<script lang="ts">
	import { iconFiles, iconHome, iconInbox } from '../../icons/index.js';
	import Avatar from '../avatar/Avatar.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import * as Sidebar from './index.js';

	let {
		open = true,
		size = 'sm',
		duration
	}: { open?: boolean; size?: 'sm' | 'md'; duration?: number } = $props();
</script>

<div data-rm={duration === undefined ? '' : undefined}>
	<Sidebar.Root {open} breakpoint="0px" style="block-size: 560px">
		<Sidebar.Panel {duration} data-testid="panel">
			<Sidebar.Content>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#home" icon={iconHome}>Home</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#tooltip" active tooltip="Fix the tooltip gap">
							<ListRowContent
								{size}
								title="Fix the tooltip gap"
								description="palta-ui"
								status="warning"
								statusLabel="Waiting for you"
							/>
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#notes" tooltip="Team notes">
							<ListRowContent {size} title="Team notes" description="3 new" icon={iconFiles} />
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#invoices" icon={iconInbox} tooltip="Invoices">
							<ListRowContent {size} title="Invoices" description="billing" />
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#backup" tooltip="Nightly backup">
							<ListRowContent
								{size}
								title="Nightly backup"
								description="storage"
								status="danger"
								statusLabel="Failed"
							/>
						</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Content>
			<Sidebar.Footer>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button tooltip="Ada Park">
							{#snippet icon()}<Avatar name="Ada Park" size="xs" decorative />{/snippet}
							<ListRowContent {size} title="Ada Park" description="Admin" />
						</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Footer>
		</Sidebar.Panel>
		<Sidebar.Inset>
			<p>Inbox</p>
		</Sidebar.Inset>
	</Sidebar.Root>
</div>
