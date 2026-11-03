<!-- An overview page: short tables, each a card under its heading with a link to the full list. -->
<script lang="ts">
	import { Button, StatusBadge, Table } from '#lib';
	import { jobs, machines } from './hosts.js';

	const shown = ['build-01', 'gpu-01', 'edge-03', 'build-04'];
	const hosts = machines.filter((host) => shown.includes(host.name));
</script>

<div class="overview">
	<div class="block">
		<div class="head">
			<h3>Hosts</h3>
			<Button size="sm" variant="ghost" href="#hosts">View all</Button>
		</div>
		<Table.Root aria-label="Host summary">
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head class="fit">Status</Table.Head>
					<Table.Head class="fit" align="end">Jobs</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each hosts as host (host.name)}
					<Table.Row>
						<Table.Cell>{host.name}</Table.Cell>
						<Table.Cell>
							<StatusBadge status={host.status}>{host.label}</StatusBadge>
						</Table.Cell>
						<Table.Cell align="end">{host.jobs}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
	<div class="block">
		<div class="head">
			<h3>Recent jobs</h3>
			<Button size="sm" variant="ghost" href="#jobs">View all</Button>
		</div>
		<Table.Root aria-label="Recent jobs">
			<Table.Header>
				<Table.Row>
					<Table.Head>Job</Table.Head>
					<Table.Head class="fit">Status</Table.Head>
					<Table.Head class="fit" align="end">Duration</Table.Head>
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
	</div>
</div>

<style>
	.overview {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: var(--palta-space-5);
		inline-size: 100%;
	}

	.block {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
		align-content: start;
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: var(--palta-control-sm);
	}

	h3 {
		margin: 0;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-medium);
	}

	/* The status and number columns take their content's width; the name takes the rest. */
	.overview :global(.fit) {
		inline-size: 1px;
	}

	.overview :global(.title) {
		inline-size: 100%;
		max-inline-size: 0;
	}

	/* The ghost button's text ends on the card's edge, as the heading starts on it. */
	.head :global(.palta-button) {
		margin-inline-end: calc(-1 * var(--palta-space-3));
	}

	/* On paper the stage has no padding, so the button's box ends on the card's edge instead. */
	:global([data-theme='paper']) .head :global(.palta-button) {
		margin-inline-end: 0;
	}
</style>
