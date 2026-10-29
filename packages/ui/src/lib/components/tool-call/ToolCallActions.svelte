<!--
@component
A row of controls in a group named by the tool's name: `ToolCall.Action` buttons, such as
Approve, and a `ToolCall.Reason` for Deny. It sits outside `ToolCall.Content`, so it shows while the
call is closed.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getToolCallRoot } from './tool-call.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getToolCallRoot('ToolCall.Actions');
</script>

<div
	bind:this={ref}
	aria-labelledby={root.nameId}
	{...rest}
	role="group"
	class={['palta-tool-call-actions', className]}
	data-slot="tool-call-actions"
>
	{@render children?.()}
</div>
