<!-- Read-only fields with a CopyButton in `end`, at both sizes. -->
<script lang="ts">
	import CopyButton from '../copy-button/CopyButton.svelte';
	import Field from '../field/Field.svelte';
	import Input from './Input.svelte';

	let { theme }: { theme?: string } = $props();

	const token = 'tok_7c41e9b2a05f4d83';
</script>

<div
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Field label="Access token" description="Sends events from your build server.">
		{#snippet child({ props })}
			<Input {...props} value={token} readonly>
				{#snippet end()}
					<CopyButton value={token} label="Copy token" />
				{/snippet}
			</Input>
		{/snippet}
	</Field>
	<Input size="sm" value={token} readonly aria-label="Small token">
		{#snippet end()}
			<CopyButton value={token} label="Copy small token" />
		{/snippet}
	</Input>
</div>
