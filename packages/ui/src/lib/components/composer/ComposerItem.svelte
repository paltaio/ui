<!--
@component
One suggestion, with `role="option"`. Committing it, by Enter, Tab or a click, replaces the trigger
and the query with `label` or `text`, followed by a space unless whitespace follows, then calls
`onSelect`. With neither, the commit removes the trigger and the query and calls `onSelect`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { LabelInit } from '../label/value.js';
	import { getComposer } from './composer.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role'> {
		/** Unique within the picker. */
		value: string;
		/** The label that replaces the trigger and the query. */
		label?: LabelInit;
		/** The text that replaces the trigger and the query, when `label` is not set. */
		text?: string;
		/** Called on commit with the key or click event. */
		onSelect?: (event: Event) => void;
		/** Skipped by the keys and not committed, but still shown. */
		disabled?: boolean;
		/** Secondary text at the end of the row. */
		detail?: Snippet;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value,
		label,
		text,
		onSelect,
		disabled = false,
		detail,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const composer = getComposer('Composer.Item');
	const highlighted = $derived(composer.highlighted !== null && composer.highlighted === ref);

	function register(node: HTMLElement) {
		return composer.addItem(node, {
			disabled: () => disabled,
			label: () => label,
			text: () => text,
			select: (event) => onSelect?.(event)
		});
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach register}
	id={`palta-composer-item-${uid}`}
	role="option"
	aria-selected={highlighted ? 'true' : 'false'}
	aria-disabled={disabled ? 'true' : undefined}
	class={['palta-list-item', 'palta-list-option', className]}
	data-slot="composer-item"
	data-value={value}
	data-highlighted={highlighted ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
>
	<span class="palta-list-item-label palta-list-option-text">{@render children?.()}</span>
	{#if detail}
		<span class="palta-list-option-detail">{@render detail()}</span>
	{/if}
</div>
