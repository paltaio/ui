<!--
A TagInput at each size beside a Button of that size, wide enough for two chips and the field on
one line, and one with more chips than fit on a line in a 240px column.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import TagInput from './TagInput.svelte';

	let { value = ['frontend', 'backend'] }: { value?: string[] } = $props();

	const many = [
		'frontend',
		'backend',
		'docs',
		'design',
		'needs-review-before-the-next-release-candidate',
		'ui'
	];
</script>

<div style="display: grid; gap: 16px; inline-size: 480px; padding: 16px">
	<div style="display: grid; grid-template-columns: 1fr auto; align-items: start; gap: 8px">
		<TagInput size="sm" {value} aria-label="Small labels" />
		<Button size="sm">Small button</Button>
	</div>
	<div style="display: grid; grid-template-columns: 1fr auto; align-items: start; gap: 8px">
		<TagInput {value} aria-label="Medium labels" />
		<Button>Medium button</Button>
	</div>
	<div data-testid="column" style="inline-size: 240px">
		<TagInput value={many} aria-label="Many labels" />
	</div>
</div>
