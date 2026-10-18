<!--
@component
The call's input, in a group named by its label. Given `code`, it renders a `CodeBlock` that shows
the first `lines` lines and a button that shows the rest; otherwise it renders its children.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import ToolCallSection from './ToolCallSection.svelte';

	interface Props extends Omit<ComponentProps<typeof ToolCallSection>, 'part' | 'label' | 'error'> {
		/** Defaults to the `toolInput` message. */
		label?: string;
	}

	let { label, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
</script>

<ToolCallSection bind:ref {...rest} part="input" label={label ?? config.messages.toolInput} />
