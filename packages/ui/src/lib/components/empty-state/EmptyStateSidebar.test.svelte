<!-- Small empty states in sidebar groups, beside a group with a row. -->
<script lang="ts">
	import { iconInbox, iconServer } from '../../icons/index.js';
	import * as Sidebar from '../sidebar/index.js';
	import EmptyState from './EmptyState.svelte';

	let { open = true }: { open?: boolean } = $props();
</script>

<div data-rm>
	<Sidebar.Root {open} shortcut={false} breakpoint="0px" style="block-size: 480px">
		<Sidebar.Panel data-testid="panel">
			<Sidebar.Content>
				<Sidebar.Group label="Deployments">
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button href="#web" icon={iconServer}>Deploy web-01</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Group>
				<Sidebar.Group label="Sessions" collapsible>
					<EmptyState size="sm" title="No sessions yet" data-testid="text">
						Start one from a project.
					</EmptyState>
				</Sidebar.Group>
				<Sidebar.Group label="Waiting">
					<EmptyState size="sm" icon={iconInbox} title="Nothing waits on you" data-testid="icon" />
				</Sidebar.Group>
			</Sidebar.Content>
		</Sidebar.Panel>
		<Sidebar.Inset />
	</Sidebar.Root>
</div>
