<!--
A sheet at the end edge with a host's facts and its jobs. The table has no `variant`: inside
`Dialog.Content` it is plain, on the sheet's surface. The close button is the sheet's first
control, so focus starts on it.
-->
<script lang="ts">
	import { Button, Dialog, StatusBadge, Table } from '#lib';
	import { iconClose, iconServer } from '#lib/icons/index.js';
	import { jobs } from './hosts.js';
</script>

<Dialog.Root>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconServer}>Open build-01</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content side="end" class="host-sheet">
		<div class="head">
			<Dialog.Title>build-01</Dialog.Title>
			<StatusBadge status="success">Online</StatusBadge>
			<Dialog.Close>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconClose}
						aria-label="Close"
						class="close"
					/>
				{/snippet}
			</Dialog.Close>
		</div>
		<dl class="facts">
			<dt>Region</dt>
			<dd>eu-west</dd>
			<dt>Version</dt>
			<dd>2.4.1</dd>
			<dt>Uptime</dt>
			<dd>16d 4h</dd>
		</dl>
		<Table.Root aria-label="Jobs on build-01">
			<Table.Header>
				<Table.Row>
					<Table.Head>Job</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head align="end">Duration</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each jobs as job (job.title)}
					<Table.Row>
						<Table.Cell class="title" title={job.title}>{job.title}</Table.Cell>
						<Table.Cell>
							<StatusBadge status={job.status}>{job.label}</StatusBadge>
						</Table.Cell>
						<Table.Cell align="end">{job.duration}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</Dialog.Content>
</Dialog.Root>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	/* The close button ends the row 16px from the sheet's edge, without making the row taller. */
	.head :global(.close) {
		margin-block: calc(-1 * var(--palta-space-1));
		margin-inline: auto calc(-1 * var(--palta-space-1));
	}

	.facts {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: var(--palta-space-1) var(--palta-space-4);
		margin: var(--palta-space-3) 0 var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}

	/* The table's text lines up with the sheet's; its cells carry 12px of padding. */
	:global(.host-sheet .palta-table-container) {
		margin-inline: calc(-1 * var(--palta-space-3));
	}

	:global(.host-sheet .title) {
		max-inline-size: 7rem;
	}
</style>
