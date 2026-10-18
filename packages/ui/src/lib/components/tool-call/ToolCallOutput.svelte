<!--
@component
The call's output, in a group named by its label. Given `code`, it renders a `CodeBlock` that shows
the first `lines` lines and a button that shows the rest; otherwise it renders its children.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import ToolCallSection from './ToolCallSection.svelte';

	interface Props extends Omit<ComponentProps<typeof ToolCallSection>, 'part' | 'label'> {
		/** Defaults to the `toolOutput` message, or `toolError` with `error`. */
		label?: string;
	}

	let { label, error = false, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
</script>

<ToolCallSection
	bind:ref
	{...rest}
	part="output"
	{error}
	label={label ?? (error ? config.messages.toolError : config.messages.toolOutput)}
/>
