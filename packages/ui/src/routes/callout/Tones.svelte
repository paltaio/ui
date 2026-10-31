<!-- A callout in each tone, with a title and a one-line body. -->
<script lang="ts">
	import { Callout } from '#lib';
</script>

<div class="stack">
	<Callout title="Session archived">It is read-only. Restore it to send messages.</Callout>
	<Callout tone="info" title="Kit updated">Sessions you start from now on use kit v14.</Callout>
	<Callout tone="success" title="build-02 paired">
		It has the default kit and can run sessions.
	</Callout>
	<Callout tone="warning" title="Weekly quota 92% used">It resets Monday at 09:00.</Callout>
	<Callout tone="danger" title="build-01 is offline">
		Sessions on it are paused until it reconnects.
	</Callout>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}
</style>
