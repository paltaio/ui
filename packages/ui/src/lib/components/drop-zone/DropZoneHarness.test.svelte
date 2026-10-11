<!-- A composer in a DropZone: a textarea and a line of text with a nested element. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import DropZone from './DropZone.svelte';

	let {
		theme,
		reducedMotion = false,
		...props
	}: Omit<ComponentProps<typeof DropZone>, 'children'> & {
		theme?: string;
		reducedMotion?: boolean;
	} = $props();
</script>

<div
	data-theme={theme}
	data-rm={reducedMotion ? '' : undefined}
	style="padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<DropZone {...props} data-testid="zone" style="border-radius: 8px; padding: 8px">
		<Textarea aria-label="Message" rows={2} />
		<p>Attach a log or a <strong data-testid="nested">screenshot</strong>.</p>
	</DropZone>
</div>
