<!--
@component
A text field: an `<input>` inside a box that holds an optional leading `icon` and trailing `end`
content. `class` goes to the box; other attributes go to the `<input>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import './input.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		'type' | 'size' | 'value' | 'class' | 'children'
	> {
		type?: 'text' | 'email' | 'password' | 'search' | 'number' | 'url';
		/** Defaults to `md`. The heights of the `Button` sizes. */
		size?: 'sm' | 'md';
		/** Bindable. A number or `null` for `type="number"`. */
		value?: string | number | null;
		/** Shown before the text, hidden from assistive technology. */
		icon?: IconData;
		/** Shown after the text, such as a ghost icon `Button` or a `Kbd`. */
		end?: Snippet;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		type = 'text',
		size = 'md',
		value = $bindable(),
		icon,
		end,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	/** A press on the box or the icon puts the caret in the field, as a press on the text would. */
	function focusOnPress(node: HTMLElement) {
		return on(node, 'mousedown', (event) => {
			if (!(event.target instanceof Element) || event.target.closest('input, a, button')) return;
			event.preventDefault();
			ref?.focus();
		});
	}
</script>

<span {@attach focusOnPress} class={['palta-input', className]} data-slot="input" data-size={size}>
	{#if icon}
		<Icon {icon} />
	{/if}
	<input
		bind:this={ref}
		bind:value
		{...rest}
		{type}
		class="palta-input-control"
		data-slot="input-control"
	/>
	{#if end}
		<span class="palta-input-end" data-slot="input-end">{@render end()}</span>
	{/if}
</span>
