<!--
Group marks: a collapsible group "Admin" whose badge is a `CountDot` with hidden words, and a plain
group "Jobs" whose badge is a count before its action. Rows carry badges of their own.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconCompose, iconMembers, iconRuns, iconServer } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import CountDot from '../count-badge/CountDot.svelte';
	import * as Sidebar from './index.js';

	let { dir = 'ltr', adminOpen = true }: { dir?: Direction; adminOpen?: boolean } = $props();
</script>

<Config {dir}>
	<div {dir} data-rm="">
		<Sidebar.Root breakpoint="0px" style="block-size: 480px">
			<Sidebar.Panel>
				<Sidebar.Content>
					<Sidebar.Group label="Admin" collapsible open={adminOpen} data-testid="admin">
						{#snippet badge()}
							<CountDot tone="danger" />
							<span class="hidden">1 host down</span>
						{/snippet}
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#hosts" icon={iconServer}>
									Hosts
									{#snippet badge()}1 down{/snippet}
								</Sidebar.Button>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button href="#users" icon={iconMembers}>Users</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Group>
					<Sidebar.Group label="Jobs" data-testid="jobs">
						{#snippet badge()}3{/snippet}
						{#snippet action()}
							<Button size="sm" variant="ghost" icon={iconCompose} aria-label="New job" />
						{/snippet}
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#queue" icon={iconRuns}>
									Queue
									{#snippet badge()}12{/snippet}
								</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Group>
				</Sidebar.Content>
			</Sidebar.Panel>
			<Sidebar.Inset>
				<p>Hosts</p>
			</Sidebar.Inset>
		</Sidebar.Root>
	</div>
</Config>

<style>
	.hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
