<!--
200 events grouped by day in a card of fixed height. The header and each day's header stay in view
while the events scroll.
-->
<script lang="ts">
	import { StatusBadge, Table } from '#lib';
	import { eventDays } from './events.js';
</script>

<div class="events">
	<Table.Root aria-label="Events by day" density="compact" stack containerClass="events-scroll">
		<Table.Header>
			<Table.Row>
				<Table.Head type="time">Time</Table.Head>
				<Table.Head>Level</Table.Head>
				<Table.Head>Source</Table.Head>
				<Table.Head minWidth="20rem">Message</Table.Head>
				<Table.Head type="id">Event</Table.Head>
			</Table.Row>
		</Table.Header>
		{#each eventDays as day (day.label)}
			<Table.Group label={day.label} count={`${day.events.length} events`}>
				{#each day.events as event (event.id)}
					<Table.Row>
						<Table.Cell stack="fact" label="Time" type="time">{event.time}</Table.Cell>
						<Table.Cell stack="state">
							<StatusBadge variant="ghost" status={event.tone}>{event.level}</StatusBadge>
						</Table.Cell>
						<Table.Cell stack="fact" label="Source">{event.source}</Table.Cell>
						<Table.Cell stack="title" lines={event.long ? 2 : 1}>
							{event.message}
						</Table.Cell>
						<Table.Cell stack="line" label="Event" type="id">{event.id}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Group>
		{/each}
	</Table.Root>
</div>

<style>
	.events {
		inline-size: 100%;
	}

	.events :global(.events-scroll) {
		block-size: 22rem;
	}
</style>
