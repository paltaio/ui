<script lang="ts">
	import * as RadioGroup from './index.js';

	interface Option {
		value: string;
		label: string;
		description?: string;
		'aria-label'?: string;
		'aria-labelledby'?: string;
		'aria-describedby'?: string;
	}

	let {
		value,
		options,
		columns,
		disabled = false,
		invalid = false
	}: {
		value?: string;
		options: Option[];
		columns?: 1 | 2 | 3;
		disabled?: boolean;
		invalid?: boolean;
	} = $props();
</script>

<p id="storage-note">Billed by the month.</p>
<p id="storage-name">Hard disk drive</p>
<div style="inline-size: 40rem">
	<RadioGroup.Root
		variant="card"
		{columns}
		{disabled}
		{value}
		aria-label="Storage"
		aria-invalid={invalid ? 'true' : undefined}
	>
		{#each options as { label, ...item } (item.value)}
			<RadioGroup.Item {...item}>{label}</RadioGroup.Item>
		{/each}
	</RadioGroup.Root>
</div>
