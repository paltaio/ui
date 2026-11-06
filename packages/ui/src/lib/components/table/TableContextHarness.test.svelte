<script lang="ts">
	import * as ContextMenu from '../context-menu/index.js';
	import * as Table from './index.js';
	import type { TableVariant } from './types.js';

	let {
		variant,
		selected = [],
		footer = false
	}: {
		variant?: TableVariant;
		/** Names of the selected hosts. */
		selected?: string[];
		footer?: boolean;
	} = $props();

	const hosts = ['host-01', 'host-02', 'host-03', 'host-04'];
	const to = '[data-testid="stage"]';
</script>

<input aria-label="Start" />

<div data-testid="stage" data-rm="">
	<Table.Root aria-label="Hosts" {variant}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head data-testid="header-region">Region</Table.Head>
				<Table.Head>Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host)}
				<ContextMenu.Root>
					<ContextMenu.Trigger>
						{#snippet child({ props })}
							<Table.Row {...props} data-testid={host} selected={selected.includes(host)}>
								<Table.Cell>{host}</Table.Cell>
								<Table.Cell>eu-west</Table.Cell>
								<Table.Cell>20 GB</Table.Cell>
							</Table.Row>
						{/snippet}
					</ContextMenu.Trigger>
					<ContextMenu.Content aria-label={`Actions for ${host}`} {to}>
						<ContextMenu.Item>Pin</ContextMenu.Item>
					</ContextMenu.Content>
				</ContextMenu.Root>
			{/each}
		</Table.Body>
		{#if footer}
			<Table.Footer>
				<Table.Row>
					<Table.Cell>Total</Table.Cell>
					<Table.Cell data-testid="footer-region" />
					<Table.Cell>80 GB</Table.Cell>
				</Table.Row>
			</Table.Footer>
		{/if}
	</Table.Root>
</div>
