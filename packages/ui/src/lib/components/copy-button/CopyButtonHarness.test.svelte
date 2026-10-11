<!-- A copy button beside a value, on a card surface. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import CopyButton from './CopyButton.svelte';

	let {
		theme,
		messages,
		...props
	}: { theme?: string; messages?: Partial<Messages> } & Partial<ComponentProps<typeof CopyButton>> =
		$props();
</script>

<Config {messages}>
	<div
		data-theme={theme}
		style="display: flex; align-items: center; gap: 8px; padding: 16px; background-color: var(--palta-color-surface-card)"
	>
		<code>key_4f9a2c</code>
		<CopyButton value="key_4f9a2c" {...props} />
	</div>
</Config>
