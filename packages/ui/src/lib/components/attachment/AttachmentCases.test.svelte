<!-- Chips in every status, with and without buttons, a link and a long name. -->
<script lang="ts">
	import Attachment from './Attachment.svelte';

	let { theme, reducedMotion = false }: { theme?: string; reducedMotion?: boolean } = $props();

	const remove = () => {};
</script>

<div
	data-theme={theme}
	data-rm={reducedMotion ? '' : undefined}
	style="display: flex; flex-wrap: wrap; gap: 8px; inline-size: 480px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Attachment name="release-notes.md" size={2048} type="text/markdown" onRemove={remove} />
	<Attachment name="build-output.log" size={512} href="#log" />
	<Attachment
		name="quarterly-infrastructure-capacity-review-final-version.pdf"
		size={1_234_567}
		type="application/pdf"
		onRemove={remove}
	/>
	<Attachment name="archive.zip" status="uploading" progress={0.42} onRemove={remove} />
	<Attachment name="dump.bin" status="uploading" onRemove={remove} />
	<Attachment
		name="screenshot.png"
		type="image/png"
		status="error"
		error="Larger than 10 MB"
		onRetry={remove}
		onRemove={remove}
	/>
	<Attachment name="notes.txt" status="error" />
</div>
