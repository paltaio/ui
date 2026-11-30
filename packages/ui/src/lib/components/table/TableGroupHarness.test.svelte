<!--
Events grouped by day in a box `width` wide: one `Table.Group` per entry of `sizes`, labelled
"Day 1", "Day 2", ... with a count such as "4 events". Rows are `ev-1-1`, `ev-1-2`, ... by test id,
each with a checkbox, the event as the title, the host as a fact, a time and a row menu.
-->

<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, Table } from '#lib';
	import type { TableVariant } from '#lib';
	import { iconMore } from '../../icons/index.js';

	let {
		sizes = [4, 4],
		variant,
		stack = false,
		width = '800px',
		bounded = false,
		footer = false,
		selected = [],
		plainHeader = false
	}: {
		/** Rows in each group. */
		sizes?: number[];
		variant?: TableVariant;
		stack?: boolean;
		/** Inline size of the box around the table. */
		width?: string;
		/** Gives the scroll container a fixed height. */
		bounded?: boolean;
		footer?: boolean;
		/** Names of the selected events. */
		selected?: string[];
		/** Leaves the header with no control: no select-all checkbox, no sort button. */
		plainHeader?: boolean;
	} = $props();

	const picked = new SvelteSet<string>(untrack(() => selected));
	const groups = $derived(
		sizes.map((size, g) => ({
			label: `Day ${g + 1}`,
			count: `${size} events`,
			rows: Array.from({ length: size }, (_, i) => `ev-${g + 1}-${i + 1}`)
		}))
	);
</script>

{#snippet rows(names: string[])}
	{#each names as name, index (name)}
		<Table.Row selected={picked.has(name)} data-testid={name}>
			<Table.Cell>
				<Checkbox
					aria-label={`Select ${name}`}
					checked={picked.has(name)}
					onCheckedChange={(on) => (on ? picked.add(name) : picked.delete(name))}
				/>
			</Table.Cell>
			<Table.Cell stack="title">Event {name}</Table.Cell>
			<Table.Cell stack="fact" label="Host">host-0{(index % 3) + 1}</Table.Cell>
			<Table.Cell type="time">0{index % 10}:15</Table.Cell>
			<Table.Cell actions>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="sm"
								icon={iconMore}
								aria-label={`Actions for ${name}`}
							/>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>Pin</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</Table.Cell>
		</Table.Row>
	{/each}
{/snippet}

<div style:inline-size={width}>
	<Table.Root
		aria-label="Events"
		{variant}
		{stack}
		containerClass={bounded ? 'bounded' : undefined}
	>
		<Table.Header>
			<Table.Row>
				<Table.Head>
					{#if plainHeader}
						Selected
					{:else}
						<Checkbox aria-label="Select all events" />
					{/if}
				</Table.Head>
				<Table.Head>Event</Table.Head>
				<Table.Head>Host</Table.Head>
				<Table.Head type="time">Time</Table.Head>
				<Table.Head actions>Actions</Table.Head>
			</Table.Row>
		</Table.Header>
		{#each groups as group, g (group.label)}
			<Table.Group label={group.label} count={group.count} data-testid={`group-${g + 1}`}>
				{@render rows(group.rows)}
			</Table.Group>
		{/each}
		{#if footer}
			<Table.Footer>
				<Table.Row>
					<Table.Cell colspan={2}>Total</Table.Cell>
					<Table.Cell data-testid="footer-host" />
					<Table.Cell />
					<Table.Cell />
				</Table.Row>
			</Table.Footer>
		{/if}
	</Table.Root>
</div>

<style>
	:global(.bounded) {
		block-size: calc(var(--palta-space-12) * 5);
	}
</style>
