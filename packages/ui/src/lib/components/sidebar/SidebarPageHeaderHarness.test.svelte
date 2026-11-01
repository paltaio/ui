<!--
A sidebar with one row in its header, beside a page header with a trail and an action at the top
of the inset. `open` collapses the panel.
-->
<script lang="ts">
	import { iconHome } from '../../icons/index.js';
	import Breadcrumb from '../breadcrumb/Breadcrumb.svelte';
	import Button from '../button/Button.svelte';
	import PageHeader from '../page-header/PageHeader.svelte';
	import * as Sidebar from './index.js';

	let { open = true }: { open?: boolean } = $props();
</script>

<Sidebar.Root {open}>
	<Sidebar.Panel>
		<Sidebar.Header>
			<Sidebar.Menu>
				<Sidebar.Item>
					<Sidebar.Button href="#overview" icon={iconHome}>Overview</Sidebar.Button>
				</Sidebar.Item>
			</Sidebar.Menu>
		</Sidebar.Header>
	</Sidebar.Panel>
	<Sidebar.Inset>
		<PageHeader title="Servers">
			{#snippet context()}
				<Breadcrumb
					items={[
						{ id: 'admin', label: 'Admin', href: '#admin' },
						{ id: 'servers', label: 'Servers' }
					]}
				/>
			{/snippet}
			{#snippet actions()}<Button size="sm" variant="primary">Pair a server</Button>{/snippet}
		</PageHeader>
	</Sidebar.Inset>
</Sidebar.Root>
