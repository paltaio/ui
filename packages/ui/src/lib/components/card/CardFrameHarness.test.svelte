<!--
A Callout, a CodeBlock, a bubble Message and a Prose holding a bare `pre` (test ids `callout`,
`code-block`, `bubble`, `prose`), in a surface Card's `md` section, in a flat Card's, or on the
page. The Card's test id is `card`. After a surface Card, a second Callout (`beside`) follows in the
same parent. `theme` sets `data-theme` around them.
-->
<script lang="ts">
	import { Callout, Card, CodeBlock, Message, Prose } from '#lib';

	let { place = 'surface', theme }: { place?: 'surface' | 'flat' | 'page'; theme?: string } =
		$props();
</script>

{#snippet parts()}
	<Callout title="Maintenance window" data-testid="callout">
		Hosts in eu-west restart at 02:00.
	</Callout>
	<CodeBlock code="systemctl restart worker" data-testid="code-block" />
	<Message.Root variant="bubble" label="Restart request" data-testid="bubble">
		<Message.Body><p>Restart the workers in eu-west.</p></Message.Body>
	</Message.Root>
	<Prose data-testid="prose">
		<pre><code>journalctl -u worker</code></pre>
	</Prose>
{/snippet}

<div class="column" data-theme={theme}>
	{#if place === 'page'}
		{@render parts()}
	{:else}
		<Card.Root variant={place} data-testid="card">
			<Card.Section>{@render parts()}</Card.Section>
		</Card.Root>
		{#if place === 'surface'}
			<Callout title="Next window" data-testid="beside">Hosts in us-east restart at 03:00.</Callout>
		{/if}
	{/if}
</div>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: 480px;
	}
</style>
