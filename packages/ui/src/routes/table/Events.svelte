<!-- An event log: a compact card table whose caption holds its title, a count and a filter. -->
<script lang="ts">
	import { Select, StatusBadge, Table, type BadgeTone } from '#lib';

	const events: {
		time: string;
		level: BadgeTone;
		label: string;
		source: string;
		message: string;
	}[] = [
		{
			time: '14:02:11',
			level: 'danger',
			label: 'Error',
			source: 'edge-03',
			message: 'Lost the connection after 3 retries'
		},
		{
			time: '14:01:56',
			level: 'warning',
			label: 'Warning',
			source: 'runner-05',
			message: 'Draining: 2 jobs left before the restart'
		},
		{
			time: '14:01:40',
			level: 'info',
			label: 'Info',
			source: 'gpu-01',
			message: 'Downloading 2.4.1 (48 MB)'
		},
		{
			time: '14:00:03',
			level: 'success',
			label: 'Done',
			source: 'build-01',
			message: 'Nightly backup finished in 14m 08s'
		},
		{
			time: '13:58:47',
			level: 'neutral',
			label: 'Note',
			source: 'scheduler',
			message: 'build-04 went offline for maintenance'
		},
		{
			time: '13:57:12',
			level: 'info',
			label: 'Info',
			source: 'build-02',
			message: 'Started the arm64 image rebuild'
		},
		{
			time: '13:55:30',
			level: 'danger',
			label: 'Error',
			source: 'build-01',
			message: 'Upload to eu-west failed: no space left on the target disk'
		}
	];

	const levels = [
		{ value: 'all', label: 'All levels' },
		{ value: 'problems', label: 'Errors and warnings' }
	];
	let level = $state('all');
	const shown = $derived(
		level === 'all'
			? events
			: events.filter((event) => event.level === 'danger' || event.level === 'warning')
	);
</script>

<div class="frame">
	<Table.Root aria-label="Events" density="compact">
		<Table.Caption>
			<span class="band">
				<span class="name">Events</span>
				<span class="count">{shown.length} in the last hour</span>
				<span class="filter">
					<Select.Root bind:value={level} items={levels}>
						<Select.Trigger size="sm" aria-label="Level" />
						<Select.Content>
							{#each levels as item (item.value)}
								<Select.Item value={item.value}>{item.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</span>
			</span>
		</Table.Caption>
		<Table.Header>
			<Table.Row>
				<Table.Head>Time</Table.Head>
				<Table.Head class="level"><span class="word">Level</span></Table.Head>
				<Table.Head class="wide-only">Source</Table.Head>
				<Table.Head>Message</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each shown as event (event.time)}
				<Table.Row>
					<Table.Cell class="time">{event.time}</Table.Cell>
					<Table.Cell>
						<StatusBadge variant="ghost" status={event.level}>
							<span class="word">{event.label}</span>
						</StatusBadge>
					</Table.Cell>
					<Table.Cell class="secondary wide-only">{event.source}</Table.Cell>
					<Table.Cell class="message" title={event.message}>
						{event.message}
						<span class="source">{event.source}</span>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.frame {
		inline-size: 100%;
	}

	/* The filter's row is pulled into the caption's line, so a one-line caption stays 40px tall. */
	.band {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-1) var(--palta-space-2);
		margin-block: calc((var(--palta-leading-small) - var(--palta-control-sm)) / 2);
	}

	.name {
		font-weight: var(--palta-weight-medium);
	}

	.count {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	.filter {
		inline-size: 11rem;
		margin-inline-start: auto;
	}

	.frame :global(.time) {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	.frame :global(.secondary) {
		color: var(--palta-color-content-secondary);
	}

	.frame :global(.message) {
		inline-size: 100%;
		max-inline-size: 0;
	}

	.source {
		display: none;
	}

	/* Narrow, the level is its glyph alone and the message wraps to the lines it needs. */
	@media (width < 48rem) {
		.frame :global(.wide-only) {
			display: none;
		}

		.word {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}

		.frame :global(.message) {
			padding-block: var(--palta-space-2);
			white-space: normal;
		}

		.frame :global(:is(.level, .time)) {
			inline-size: 1px;
		}

		.source {
			display: block;
			color: var(--palta-color-content-secondary);
			font-size: var(--palta-text-small);
			line-height: var(--palta-leading-small);
		}

		.frame :global(.palta-table-body .palta-table-cell) {
			vertical-align: top;
			padding-block-start: var(--palta-space-2);
		}
	}
</style>
