<!--
@component
A native `<input type="radio">` of the group, drawn as a round field box with a dot when checked.
With `children` it renders inside a `<label>` that holds them, and `class` goes to the label;
without them, give it an `id` for a label of your own. Other attributes go to the `<input>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getRadioGroup } from './context.js';
	import '../input/input.css';
	import './radio-group.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		'type' | 'name' | 'value' | 'checked' | 'required' | 'disabled' | 'class' | 'children'
	> {
		/** The value the group takes when this item is checked. */
		value: string;
		disabled?: boolean;
		/** The label, rendered after the radio. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		value,
		disabled = false,
		children,
		class: className,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const group = getRadioGroup('RadioGroup.Item');

	/** The radios take back their default with a form reset; the group's value follows. */
	function resetWithForm(node: HTMLInputElement) {
		if (node.form) return on(node.form, 'reset', () => group.reset());
	}
</script>

{#snippet radio()}
	<input
		bind:this={ref}
		{@attach resetWithForm}
		defaultChecked={group.initial === value}
		{...rest}
		type="radio"
		class={['palta-radio', !children && className]}
		data-slot="radio-group-radio"
		name={group.name}
		{value}
		checked={group.value === value}
		disabled={group.disabled || disabled}
		required={group.required}
		onchange={(event) => {
			onchange?.(event);
			if (event.currentTarget.checked) group.select(value);
		}}
	/>
{/snippet}

{#if children}
	<label class={['palta-radio-group-item', className]} data-slot="radio-group-item">
		{@render radio()}
		{@render children()}
	</label>
{:else}
	{@render radio()}
{/if}
