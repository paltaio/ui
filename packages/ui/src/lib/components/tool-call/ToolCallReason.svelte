<!--
@component
The Deny control of `ToolCall.Actions`, with an optional field for the reason. With
`mode="on-deny"` a press on Deny shows the field, a confirm button and Cancel; with
`mode="inline"` the field is always there, before Deny. Enter in the field denies. After `onDeny`
runs, focus moves to the call's trigger, unless it called `event.preventDefault()`.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { isComposing } from '../../keys/composition.js';
	import Button from '../button/Button.svelte';
	import Input from '../input/Input.svelte';
	import { getToolCallRoot } from './tool-call.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/**
		 * Called once per denial with the field's text, trimmed, or `''`, and the click or keydown
		 * that denied.
		 */
		onDeny: (reason: string, event: Event) => void;
		/**
		 * A denial is in flight: the button that denies shows a spinner and ignores presses, Cancel is
		 * disabled, and in the field Enter does not deny and Escape does not go back.
		 */
		loading?: boolean;
		/** Defaults to `on-deny`: the field shows after a press on Deny. `inline` always shows it. */
		mode?: 'on-deny' | 'inline';
		/** The field's label. Defaults to the `toolReason` message. */
		label?: string;
		/** Defaults to the `toolReasonPlaceholder` message. */
		placeholder?: string;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		onDeny,
		loading = false,
		mode = 'on-deny',
		label,
		placeholder,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const root = getToolCallRoot('ToolCall.Reason');
	const id = $props.id();

	let step: 'deny' | 'reason' = $state('deny');
	/** The field's text, kept while the field is closed. */
	let text = $state('');
	/** Set by the press that changes the step, so the control the new step mounts takes focus. */
	let moveFocus = false;

	function show(next: 'deny' | 'reason') {
		moveFocus = true;
		step = next;
	}

	function focusOnMount(node: HTMLElement) {
		if (!moveFocus) return;
		moveFocus = false;
		node.focus();
	}

	// A denial usually changes the status, which removes the actions with the focused control.
	// The trigger stays, and its name reads the new status.
	function deny(event: Event) {
		onDeny(text.trim(), event);
		if (!event.defaultPrevented) root.trigger?.focus();
	}

	function onkeydown(event: KeyboardEvent) {
		if (isComposing(event)) return;
		if (event.key === 'Enter') {
			if (!loading) deny(event);
			event.preventDefault();
		} else if (event.key === 'Escape' && mode === 'on-deny') {
			// Stopped while loading too, so an enclosing dialog stays open during a denial.
			event.preventDefault();
			event.stopPropagation();
			if (!loading) show('deny');
		}
	}
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-tool-call-reason', className]}
	data-slot="tool-call-reason"
	data-mode={mode}
	data-step={mode === 'on-deny' ? step : undefined}
>
	{#if mode === 'inline' || step === 'reason'}
		<span class="palta-tool-call-reason-field" data-slot="tool-call-reason-field">
			<label class="palta-tool-call-reason-label" for="{id}-field">
				{label ?? config.messages.toolReason}
			</label>
			<Input
				{@attach focusOnMount}
				bind:value={text}
				id="{id}-field"
				size="sm"
				placeholder={placeholder ?? config.messages.toolReasonPlaceholder}
				{onkeydown}
			/>
		</span>
	{/if}
	{#if mode === 'inline'}
		<Button size="sm" variant="ghost" {loading} data-slot="tool-call-deny" onclick={deny}>
			{config.messages.toolDeny}
		</Button>
	{:else if step === 'deny'}
		<Button
			{@attach focusOnMount}
			size="sm"
			variant="ghost"
			data-slot="tool-call-deny"
			onclick={() => show('reason')}
		>
			{config.messages.toolDeny}
		</Button>
	{:else}
		<Button size="sm" variant="soft" {loading} data-slot="tool-call-deny-confirm" onclick={deny}>
			{config.messages.toolDeny}
		</Button>
		<Button
			size="sm"
			variant="ghost"
			disabled={loading}
			data-slot="tool-call-deny-cancel"
			onclick={() => show('deny')}
		>
			{config.messages.cancel}
		</Button>
	{/if}
</div>
