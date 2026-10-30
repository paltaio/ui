<!-- A callout in each tone, with a title and a one-line body. -->
<script lang="ts">
	import { Callout } from '#lib';
</script>

<div class="stack">
	<Callout title="Session paused">Send a message to pick it up again.</Callout>
	<Callout tone="info" title="An update is ready">Restart the app to install it.</Callout>
	<Callout tone="success" title="Settings saved">
		They apply to sessions you start from now on.
	</Callout>
	<Callout tone="warning" title="Disk almost full">
		Clear old logs to keep sessions running.
	</Callout>
	<Callout tone="danger" title="Connection lost">
		Check the network. Sessions pick up again once it is back.
	</Callout>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}
</style>
