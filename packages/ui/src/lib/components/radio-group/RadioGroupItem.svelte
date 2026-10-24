<!--
@component
A native `<input type="radio">` of the group, drawn as a round field box with a dot when checked.
With `children` it renders inside a `<label>` that holds them, and `class` goes to the label;
without them, give it an `id` for a label of your own. Other attributes go to the `<input>`.
In a `segmented` group the item is always a `<label>`, a segment that its radio covers; with
`icon` and no children it is square and needs an `aria-label`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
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
		/** Shown before the children. */
		icon?: IconData;
		/** The label, rendered after the radio. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		value,
		disabled = false,
		icon,
		children,
		class: className,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const group = getRadioGroup('RadioGroup.Item');
	const segmented = $derived(group.variant === 'segmented');
	const iconOnly = $derived(icon !== undefined && children === undefined);

	if (DEV) {
		$effect(() => {
			if (segmented && iconOnly && !rest['aria-label'] && !rest['aria-labelledby'])
				console.warn('RadioGroup.Item: an icon-only segment needs aria-label or aria-labelledby');
		});
	}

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
		class={segmented ? 'palta-segment-input' : ['palta-radio', !children && className]}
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

{#if segmented}
	<label
		class={['palta-segment', className]}
		data-slot="radio-group-item"
		data-icon-only={iconOnly ? '' : undefined}
	>
		{@render radio()}
		{#if icon}
			<Icon {icon} />
		{/if}
		{#if children}
			<span class="palta-segment-label">{@render children()}</span>
		{/if}
	</label>
{:else if children}
	<label class={['palta-radio-group-item', className]} data-slot="radio-group-item">
		{@render radio()}
		{#if icon}
			<Icon {icon} />
		{/if}
		{@render children()}
	</label>
{:else}
	{@render radio()}
{/if}
