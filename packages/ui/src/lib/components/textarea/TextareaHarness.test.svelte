<!-- A Textarea with its value shown below it. -->
<script lang="ts">
	import Textarea from './Textarea.svelte';

	let {
		value = $bindable(''),
		rows,
		maxRows,
		style
	}: { value?: string; rows?: number; maxRows?: number; style?: string } = $props();
</script>

<Textarea bind:value {rows} {maxRows} {style} aria-label="Notes" />
<p data-testid="value">{value}</p>
