<!--
A stackable, two-line table of runs in a box `width` wide, in two groups, with column
types, a two-line cell, one run selected, a detail open on the first run, and a row menu.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, StatusBadge, Table } from '#lib';
	import { iconMore } from '../../icons/index.js';

	let { width = '800px', theme }: { width?: string; theme?: string } = $props();

	const days = [
		{ label: 'Monday', runs: ['run-01', 'run-02'] },
		{ label: 'Tuesday', runs: ['run-03'] }
	];
	const picked = new SvelteSet<string>(['run-02']);
	const opened = new SvelteSet<string>(['run-01']);
</script>

<div data-theme={theme} style:inline-size={width}>
	<Table.Root aria-label="Runs" stack density="two-line">
		<Table.Header>
			<Table.Row>
				<Table.Head><Checkbox aria-label="Select all runs" indeterminate /></Table.Head>
				<Table.Head sort="descending" onSort={() => {}} minWidth="10rem">Run</Table.Head>
				<Table.Head>Result</Table.Head>
				<Table.Head type="time">Started</Table.Head>
				<Table.Head type="number">Duration</Table.Head>
				<Table.Head type="id">Commit</Table.Head>
				<Table.Head actions>Actions</Table.Head>
				<Table.Head>Details</Table.Head>
			</Table.Row>
		</Table.Header>
		{#each days as day (day.label)}
			<Table.Group label={day.label} count={`${day.runs.length} runs`}>
				{#each day.runs as run (run)}
					<Table.Row
						selected={picked.has(run)}
						expanded={opened.has(run)}
						onExpandedChange={(open) => (open ? opened.add(run) : opened.delete(run))}
					>
						{#snippet detail()}
							<p>Step 3 of 5: upload the artifacts.</p>
						{/snippet}
						<Table.Cell>
							<Checkbox
								aria-label={`Select ${run}`}
								checked={picked.has(run)}
								onCheckedChange={(on) => (on ? picked.add(run) : picked.delete(run))}
							/>
						</Table.Cell>
						<Table.Cell stack="title" lines={2}
							>Nightly build of the storage service {run}</Table.Cell
						>
						<Table.Cell stack="state">
							<StatusBadge status="danger">Failed</StatusBadge>
						</Table.Cell>
						<Table.Cell stack="fact" label="Started" type="time">08:12</Table.Cell>
						<Table.Cell stack="fact" label="Duration" type="number">4m 10s</Table.Cell>
						<Table.Cell stack="line" label="Commit" type="id">9c2e41f</Table.Cell>
						<Table.Cell actions>
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											{...props}
											variant="ghost"
											size="sm"
											icon={iconMore}
											aria-label={`Actions for ${run}`}
										/>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content>
									<DropdownMenu.Item>Retry</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</Table.Cell>
						<Table.Cell><Table.Expand label={`Details of ${run}`} /></Table.Cell>
					</Table.Row>
				{/each}
			</Table.Group>
		{/each}
	</Table.Root>
</div>
