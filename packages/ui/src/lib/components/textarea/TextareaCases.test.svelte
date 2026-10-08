<!-- Textareas in Fields: rows and states. -->
<script lang="ts">
	import Field from '../field/Field.svelte';
	import Textarea from './Textarea.svelte';

	let { theme }: { theme?: string } = $props();

	const changelog = [
		'Rotate TLS certificates on the public load balancers.',
		'Move the invoices table to the new storage pool.',
		'Raise the worker group to 6 hosts.',
		'Pin snapshot nightly-0612 for the audit.',
		'Patch the kernel on build-01 and build-02.',
		'Retire cache-01 after the traffic moves to cache-02.',
		'Turn on health checks for the edge-cache group.'
	].join('\n');
</script>

<div
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 360px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Field label="Release notes" description="Starts at 3 lines and grows with the text.">
		{#snippet child({ props })}
			<Textarea {...props} />
		{/snippet}
	</Field>
	<Field label="Changes" description="Grows to 5 lines, then scrolls.">
		{#snippet child({ props })}
			<Textarea {...props} rows={2} maxRows={5} value={changelog} />
		{/snippet}
	</Field>
	<Field label="Reason">
		{#snippet child({ props })}
			<Textarea {...props} rows={2} value="Scheduled maintenance" disabled />
		{/snippet}
	</Field>
	<Field label="Rollback plan" description="Set by the group owner.">
		{#snippet child({ props })}
			<Textarea
				{...props}
				rows={2}
				value="Restore the snapshot taken before the update."
				readonly
			/>
		{/snippet}
	</Field>
	<Field label="Summary" error="Write a summary of at most 140 characters.">
		{#snippet child({ props })}
			<Textarea
				{...props}
				rows={2}
				value="Rotated every certificate on the public load balancers, then restarted the proxies one group at a time, waiting for the health checks of each group before going on to the next one."
			/>
		{/snippet}
	</Field>
</div>
