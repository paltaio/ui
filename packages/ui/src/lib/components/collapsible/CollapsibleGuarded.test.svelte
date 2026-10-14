<script lang="ts">
	import * as Collapsible from './index.js';

	let {
		accept = false
	}: {
		/** Whether the setter of the binding takes each change into `open`. */
		accept?: boolean;
	} = $props();

	let open = $state(false);
</script>

<div data-rm>
	<Collapsible.Root
		bind:open={
			() => open,
			(value) => {
				if (accept) open = value;
			}
		}
		data-testid="root"
	>
		<Collapsible.Trigger>Retention</Collapsible.Trigger>
		<Collapsible.Content data-testid="content">
			<p>Daily snapshots are kept for 30 days.</p>
		</Collapsible.Content>
	</Collapsible.Root>
</div>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
