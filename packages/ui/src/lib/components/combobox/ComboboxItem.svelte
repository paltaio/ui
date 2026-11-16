<!--
@component
One choice of the combobox, with `role="option"` and a check at the end while selected, or while
picked with `multiple`. Renders `children` as the row, or `label` without them. Hidden while the
filter leaves it out.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconCheck } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getCombobox, getComboboxGroup } from './combobox.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role' | 'hidden'> {
		value: string;
		/**
		 * Shown in the field, or on its chip with `multiple`, while selected, and matched by the
		 * filter. Defaults to the text of the row.
		 */
		label?: string;
		/** Secondary text in a column at the end of the row, before the check. */
		detail?: string;
		/** More text the filter matches, such as a code that the label does not contain. */
		keywords?: readonly string[];
		/** Skipped by the keys and not chosen, but still shown. */
		disabled?: boolean;
		class?: ClassValue;
		/** The row, such as an icon and a line of secondary text next to the label. */
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value,
		label,
		detail,
		keywords = [],
		disabled = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const combobox = getCombobox('Combobox.Item');
	const group = getComboboxGroup();
	const selected = $derived(combobox.selects(value));
	const highlighted = $derived(
		combobox.list.highlighted !== null && combobox.list.highlighted === ref
	);
	const shown = $derived(combobox.shows(value, label ?? combobox.labelOf(value) ?? '', keywords));

	/** Gives the combobox the label of the value, for the field and the filter. */
	function register(node: HTMLElement) {
		combobox.labels.set(value, label ?? (node.textContent ?? '').trim());
	}

	/** Counts the item as shown, for `Combobox.Empty` and the group. */
	function count(node: HTMLElement) {
		if (shown) return combobox.count(node, group);
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach count}
	id={`palta-combobox-item-${uid}`}
	role="option"
	aria-selected={selected ? 'true' : 'false'}
	aria-disabled={disabled ? 'true' : undefined}
	hidden={!shown}
	class={['palta-list-item', 'palta-list-option', className]}
	data-slot="combobox-item"
	data-value={value}
	data-state={selected ? 'checked' : 'unchecked'}
	data-highlighted={highlighted ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
>
	<span
		{@attach register}
		class="palta-list-item-label palta-list-option-text"
		data-slot="combobox-item-text"
	>
		{#if children}{@render children()}{:else}{label}{/if}
	</span>
	{#if detail}
		<span class="palta-list-option-detail" data-slot="combobox-item-detail">{detail}</span>
	{/if}
	<span class="palta-list-indicator" data-slot="combobox-item-indicator">
		{#if selected}
			<Icon icon={iconCheck} />
		{/if}
	</span>
</div>
