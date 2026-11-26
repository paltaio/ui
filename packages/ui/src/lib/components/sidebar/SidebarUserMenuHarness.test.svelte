<!--
The signed-in user in the footer: a row that is a `DropdownMenu.Trigger`, with an avatar, two
lines and an up-down icon, below a plain "Docs" row. `open` is the panel's. With `disclosure` the
content also has a "Projects" row that is a `Collapsible.Trigger`, open, over the rows it shows.
With `active` the user row is the active row.
-->
<script lang="ts">
	import { iconHome, iconLibrary, iconProject, iconUpdown } from '../../icons/index.js';
	import Avatar from '../avatar/Avatar.svelte';
	import * as Collapsible from '../collapsible/index.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Icon from '../icon/Icon.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import * as Sidebar from './index.js';

	let {
		open = true,
		disclosure = false,
		active = false
	}: { open?: boolean; disclosure?: boolean; active?: boolean } = $props();
</script>

<input aria-label="Start" />

<div data-rm="">
	<Sidebar.Root {open} breakpoint="0px" style="block-size: 480px">
		<Sidebar.Panel>
			<Sidebar.Content>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#overview" icon={iconHome}>Overview</Sidebar.Button>
					</Sidebar.Item>
					{#if disclosure}
						<Sidebar.Item>
							<Collapsible.Root open>
								<Collapsible.Trigger>
									{#snippet child({ props })}
										<Sidebar.Button {...props} icon={iconProject}>Projects</Sidebar.Button>
									{/snippet}
								</Collapsible.Trigger>
								<Collapsible.Content>
									<Sidebar.Menu>
										<Sidebar.Item>
											<Sidebar.Button href="#billing">Billing</Sidebar.Button>
										</Sidebar.Item>
									</Sidebar.Menu>
								</Collapsible.Content>
							</Collapsible.Root>
						</Sidebar.Item>
					{/if}
				</Sidebar.Menu>
			</Sidebar.Content>
			<Sidebar.Footer>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#docs" icon={iconLibrary}>Docs</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props })}
									<Sidebar.Button {...props} tooltip="Ada Park" {active}>
										{#snippet icon()}<Avatar name="Ada Park" size="xs" decorative />{/snippet}
										<ListRowContent size="sm" title="Ada Park" description="Admin" />
										{#snippet badge()}<Icon icon={iconUpdown} />{/snippet}
									</Sidebar.Button>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content side="top" align="start">
								<DropdownMenu.Item>Account</DropdownMenu.Item>
								<DropdownMenu.Item>API keys</DropdownMenu.Item>
								<DropdownMenu.Separator />
								<DropdownMenu.Item>Sign out</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Footer>
		</Sidebar.Panel>
		<Sidebar.Inset>
			<p>Overview</p>
		</Sidebar.Inset>
	</Sidebar.Root>
</div>
