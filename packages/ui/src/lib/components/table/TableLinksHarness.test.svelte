<!--
A table of backups whose names are plain links, with a Button link in each row; a last row holds a
HoverCard trigger alone in its cell and one after a link in the same cell.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import * as HoverCard from '../hover-card/index.js';
	import * as Table from './index.js';
</script>

<div style:padding="var(--palta-space-4)">
	<Table.Root aria-label="Backups">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head align="end">Size</Table.Head>
				<Table.Head>Download</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row>
				<Table.Cell><a href="#backup-nightly">nightly-2026-11-17</a></Table.Cell>
				<Table.Cell align="end">4.2 GB</Table.Cell>
				<Table.Cell>
					<Button href="#download-nightly" size="sm" variant="ghost">Download</Button>
				</Table.Cell>
			</Table.Row>
			<Table.Row>
				<Table.Cell>
					<HoverCard.Root>
						<HoverCard.Trigger>weekly</HoverCard.Trigger>
						<HoverCard.Content aria-label="Weekly">Kept for eight weeks.</HoverCard.Content>
					</HoverCard.Root>
				</Table.Cell>
				<Table.Cell align="end">3.9 GB</Table.Cell>
				<Table.Cell>
					<a href="#download-weekly">weekly.tar</a>
					<HoverCard.Root>
						<HoverCard.Trigger>pinned</HoverCard.Trigger>
						<HoverCard.Content aria-label="Pinned">Kept until unpinned.</HoverCard.Content>
					</HoverCard.Root>
				</Table.Cell>
			</Table.Row>
		</Table.Body>
	</Table.Root>
</div>
