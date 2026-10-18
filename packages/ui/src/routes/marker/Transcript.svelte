<script lang="ts">
	import { Marker, Message, Prose } from '#lib';
	import { iconHistory, iconRefresh } from '#lib/icons/index.js';
	import { at, utc } from '../message/times.js';
</script>

<div class="column thread">
	<Message.Root variant="bubble">
		<Message.Header>
			<Message.Author>Assistant</Message.Author>
			<Message.Time value={Date.UTC(2026, 9, 15, 18, 40)} format={utc} />
		</Message.Header>
		<Message.Body>
			<Prose><p>The deploy finished. All three regions serve the new build.</p></Prose>
		</Message.Body>
	</Message.Root>

	<Marker variant="divider" level={3}>Today</Marker>
	<Marker icon={iconHistory}>Session resumed</Marker>

	<Message.Root align="end" variant="bubble" label="You said">
		<Message.Body>
			<Prose><p>Can you check why the nightly job failed?</p></Prose>
		</Message.Body>
	</Message.Root>

	<Marker icon={iconRefresh}>
		Switched to the larger model at <Message.Time value={at(14, 5)} format={utc} />
	</Marker>

	<Message.Root variant="bubble">
		<Message.Header>
			<Message.Author>Assistant</Message.Author>
			<Message.Time value={at(14, 6)} format={utc} />
		</Message.Header>
		<Message.Body>
			<Prose><p>It ran out of disk while writing the backup. The volume is at 98%.</p></Prose>
		</Message.Body>
	</Message.Root>
</div>
