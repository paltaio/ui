<script lang="ts">
	import ListRow from '../list-row/ListRow.svelte';
	import * as ContextMenu from './index.js';

	const to = '[data-testid="stage"]';
</script>

<input aria-label="Start" />

<div data-testid="stage" data-rm="">
	<ContextMenu.Root>
		<ContextMenu.Trigger>
			{#snippet child({ props })}
				<ListRow {...props} href="#web-01" title="web-01" selected data-testid="host" />
			{/snippet}
		</ContextMenu.Trigger>
		<ContextMenu.Content aria-label="Actions for web-01" {to} data-testid="content">
			<ContextMenu.Item>Pin</ContextMenu.Item>
		</ContextMenu.Content>
	</ContextMenu.Root>
</div>
