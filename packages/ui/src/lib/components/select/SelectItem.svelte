<!--
@component
One choice of the select, with `role="option"` and a check at the end while selected. Renders
`children` as the row, or `label` without them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconCheck } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getSelect } from './select.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role'> {
		value: string;
		/** Shown by the trigger while selected, and matched by typeahead. Defaults to the text of the row. */
		label?: string;
		/** Secondary text in a column at the end of the row, before the check. */
		detail?: string;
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
		disabled = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const select = getSelect('Select.Item');
	const selected = $derived(select.value === value);
	const highlighted = $derived(select.highlighted !== null && select.highlighted === ref);

	/** Gives the select the label of the value, for the trigger and typeahead. */
	function register(node: HTMLElement) {
		select.labels.set(value, label ?? (node.textContent ?? '').trim());
	}
</script>

<div
	bind:this={ref}
	{...rest}
	id={`palta-select-item-${uid}`}
	role="option"
	aria-selected={selected ? 'true' : 'false'}
	aria-disabled={disabled ? 'true' : undefined}
	class={['palta-list-item', 'palta-select-item', className]}
	data-slot="select-item"
	data-value={value}
	data-state={selected ? 'checked' : 'unchecked'}
	data-highlighted={highlighted ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
>
	<span
		{@attach register}
		class="palta-list-item-label palta-select-item-text"
		data-slot="select-item-text"
	>
		{#if children}{@render children()}{:else}{label}{/if}
	</span>
	{#if detail}
		<span class="palta-select-item-detail" data-slot="select-item-detail">{detail}</span>
	{/if}
	<span class="palta-list-indicator" data-slot="select-item-indicator">
		{#if selected}
			<Icon icon={iconCheck} />
		{/if}
	</span>
</div>
