<!--
@component
A `Button` in `ToolCall.Actions`, `size="sm"` and `variant="soft"` by default. After its `onclick`
runs, focus moves to the call's trigger, unless the handler called `event.preventDefault()`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import Button from '../button/Button.svelte';
	import type { ButtonSize, ButtonVariant } from '../button/context.js';
	import { getToolCallRoot } from './tool-call.svelte.js';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Defaults to `soft`. */
		variant?: ButtonVariant;
		/** Defaults to `sm`. */
		size?: ButtonSize;
		icon?: IconData;
		disabled?: boolean;
		loading?: boolean;
		loadingLabel?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLButtonElement | null;
	}

	let {
		size = 'sm',
		variant = 'soft',
		onclick,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getToolCallRoot('ToolCall.Action');

	// An action usually changes the status, which removes the actions with the focused button.
	// The trigger is next to them and its name reads the new status.
	function click(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) root.trigger?.focus();
	}
</script>

<Button
	bind:ref
	{...rest}
	{size}
	{variant}
	class={['palta-tool-call-action', className]}
	data-slot="tool-call-action"
	onclick={click}
/>
