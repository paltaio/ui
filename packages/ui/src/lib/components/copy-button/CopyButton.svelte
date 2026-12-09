<!--
@component
A button that writes `value` to the clipboard. It shows only an icon, or with `showLabel` the icon
and `label` as text, and is then as wide as its widest text in every state. For about 1.5 seconds
after a click the icon, and with `showLabel` the text, show whether the copy worked, and a polite
live region announces it.
-->
<script lang="ts">
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconCheck, iconClone, iconStatusDanger } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import type { ButtonSize, ButtonVariant } from '../button/context.js';
	import './copy-button.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'value' | 'children' | 'type' | 'disabled' | 'onclick' | 'onerror'
	> {
		/** The text to copy, or a function that returns it at click time. */
		value: string | (() => string);
		/** Accessible name, and the text at rest with `showLabel`. Defaults to the `copy` message. */
		label?: string | undefined;
		/** Shows `label` as text beside the icon. Defaults to `false`. */
		showLabel?: boolean | undefined;
		/** Defaults to `sm`. */
		size?: ButtonSize | undefined;
		/** Defaults to `ghost`, or `soft` with `showLabel`. */
		variant?: ButtonVariant | undefined;
		disabled?: boolean | undefined;
		/** Called with the copied text after the clipboard accepted it. */
		onCopy?: ((text: string) => void) | undefined;
		/** Called when the clipboard is unavailable, rejects the write, or `value` throws. */
		onError?: ((error: unknown) => void) | undefined;
		class?: ClassValue;
		ref?: HTMLButtonElement | null;
	}

	let {
		value,
		label,
		showLabel = false,
		size = 'sm',
		variant,
		onCopy,
		onError,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	/** Milliseconds the result stays on the button. */
	const resultDuration = 1500;

	const config = getConfig();
	const name = $derived(label ?? config.messages.copy);
	/** A new object per click, so a repeated result restarts the timer and the announcement. */
	let result: { status: 'copied' | 'failed' } | null = $state(null);
	let announcement = $state('');

	// The timer and the announcement belong to the shown result: a new result or unmounting
	// clears both, which also covers a result that arrives after the component is gone. The live
	// region empties first and gets the message on the next frame, so a second "Copied" within
	// the result window is announced again.
	$effect(() => {
		announcement = '';
		if (result === null) return;
		const next = result.status;
		const frame = requestAnimationFrame(() => {
			announcement = next === 'copied' ? config.messages.copied : config.messages.copyFailed;
		});
		const timer = setTimeout(() => (result = null), resultDuration);
		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(timer);
		};
	});

	async function copy() {
		let text: string;
		try {
			text = typeof value === 'function' ? value() : value;
			if (!navigator.clipboard) throw new Error('navigator.clipboard is unavailable');
			await navigator.clipboard.writeText(text);
		} catch (error) {
			result = { status: 'failed' };
			onError?.(error);
			return;
		}
		result = { status: 'copied' };
		onCopy?.(text);
	}
</script>

<!-- All three contents stay rendered; CSS shows the one that matches the button's data-state. -->
{#snippet contents()}
	<span class="palta-copy-button-content" data-slot="copy-button-content" data-for="idle"
		><Icon icon={iconClone} />{name}</span
	>
	<span class="palta-copy-button-content" data-slot="copy-button-content" data-for="copied"
		><Icon icon={iconCheck} />{config.messages.copied}</span
	>
	<span class="palta-copy-button-content" data-slot="copy-button-content" data-for="failed"
		><Icon icon={iconStatusDanger} />{config.messages.copyFailed}</span
	>
{/snippet}

<Button
	bind:ref
	{...rest}
	class={['palta-copy-button', result && `palta-copy-button-${result.status}`, className]}
	data-slot="copy-button"
	data-state={result?.status}
	{size}
	variant={variant ?? (showLabel ? 'soft' : 'ghost')}
	icon={showLabel
		? undefined
		: result?.status === 'copied'
			? iconCheck
			: result?.status === 'failed'
				? iconStatusDanger
				: iconClone}
	aria-label={name}
	onclick={copy}
	children={showLabel ? contents : undefined}
/>
<span class="palta-copy-button-status" data-slot="copy-button-status" role="status"
	>{announcement}</span
>
