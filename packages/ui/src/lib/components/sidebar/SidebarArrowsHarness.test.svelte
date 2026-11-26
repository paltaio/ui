<!--
Menus in every part of the panel: a header menu of two rows; in the content a menu of two rows, a
collapsible group "storage" with three rows, the middle one disabled, a collapsible group "admin"
closed with two rows, and a plain group with one row; a footer menu of two rows. With `menuRow`
the plain group starts with a row that opens a menu. With `wrapped` the first content menu goes on
with a "Pinned" row whose button is inside a `ContextMenu.Trigger` area and a "Trash" row whose item
holds a wrapper with two buttons, "Trash" and "Empty trash".
-->
<script lang="ts">
	import {
		iconActivity,
		iconArchive,
		iconBackup,
		iconChart,
		iconDelete,
		iconHome,
		iconInbox,
		iconLibrary,
		iconMembers,
		iconPin,
		iconSearch,
		iconServer,
		iconSettings,
		iconSnapshot,
		iconStorage
	} from '../../icons/index.js';
	import * as ContextMenu from '../context-menu/index.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import * as Sidebar from './index.js';

	let {
		open = true,
		menuRow = false,
		wrapped = false
	}: { open?: boolean; menuRow?: boolean; wrapped?: boolean } = $props();
</script>

<input aria-label="Start" />

<div data-rm="">
	<Sidebar.Root {open} breakpoint="0px" style="block-size: 640px">
		<Sidebar.Panel data-testid="panel">
			<Sidebar.Header>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#home" icon={iconHome}>Home</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#search" icon={iconSearch}>Search</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Header>
			<Sidebar.Content>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#inbox" icon={iconInbox}>Inbox</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#drafts" icon={iconArchive}>Drafts</Sidebar.Button>
					</Sidebar.Item>
					{#if wrapped}
						<Sidebar.Item>
							<ContextMenu.Root>
								<ContextMenu.Trigger>
									<Sidebar.Button href="#pinned" icon={iconPin}>Pinned</Sidebar.Button>
								</ContextMenu.Trigger>
								<ContextMenu.Content aria-label="Actions for Pinned">
									<ContextMenu.Item>Unpin all</ContextMenu.Item>
								</ContextMenu.Content>
							</ContextMenu.Root>
						</Sidebar.Item>
						<Sidebar.Item>
							<div>
								<Sidebar.Button href="#trash" icon={iconDelete}>Trash</Sidebar.Button>
								<Sidebar.Button icon={iconDelete}>Empty trash</Sidebar.Button>
							</div>
						</Sidebar.Item>
					{/if}
				</Sidebar.Menu>
				<Sidebar.Group label="storage" collapsible>
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button href="#backups" icon={iconBackup}>Backups</Sidebar.Button>
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button icon={iconSnapshot} disabled>Snapshots</Sidebar.Button>
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button href="#volumes" icon={iconStorage}>Volumes</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Group>
				<Sidebar.Group label="admin" collapsible open={false}>
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button href="#hosts" icon={iconServer}>Hosts</Sidebar.Button>
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button href="#users" icon={iconMembers}>Users</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Group>
				<Sidebar.Group label="Reports">
					<Sidebar.Menu>
						{#if menuRow}
							<Sidebar.Item>
								<DropdownMenu.Root>
									<DropdownMenu.Trigger>
										{#snippet child({ props })}
											<Sidebar.Button {...props} icon={iconActivity}>Exports</Sidebar.Button>
										{/snippet}
									</DropdownMenu.Trigger>
									<DropdownMenu.Content>
										<DropdownMenu.Item>Export as CSV</DropdownMenu.Item>
										<DropdownMenu.Item>Export as JSON</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Root>
							</Sidebar.Item>
						{/if}
						<Sidebar.Item>
							<Sidebar.Button href="#usage" icon={iconChart}>Usage</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Group>
			</Sidebar.Content>
			<Sidebar.Footer>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#docs" icon={iconLibrary}>Docs</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button href="#settings" icon={iconSettings}>Settings</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Footer>
		</Sidebar.Panel>
		<Sidebar.Inset>
			<input aria-label="End" />
		</Sidebar.Inset>
	</Sidebar.Root>
</div>
