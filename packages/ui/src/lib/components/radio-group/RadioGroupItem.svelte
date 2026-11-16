<!--
@component
A native `<input type="radio">` of the group, drawn as a round field box with a dot when checked.
With `children` it renders inside a `<label>` that holds them, and `class` goes to the label;
without them, give it an `id` for a label of your own. Other attributes go to the `<input>`.
In a `segmented` group the item is always a `<label>`, a segment that its radio covers; with
`icon` and no children it is square and needs an `aria-label`. In a `card` group the item is
always a `<label>` card: the radio, the children as its label, and `description` under them as
the radio's description. A card draws no `icon`.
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
		/** Shown before the children. Not drawn in a card. */
		icon?: IconData;
		/** Cards only. The line under the label, read as the radio's description. */
		description?: string;
		/** The label, rendered after the radio. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		value,
		disabled = false,
		icon,
		description,
		children,
		class: className,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const group = getRadioGroup('RadioGroup.Item');
	const segmented = $derived(group.variant === 'segmented');
	const card = $derived(group.variant === 'card');
	const iconOnly = $derived(icon !== undefined && children === undefined);
	const uid = $props.id();
	const described = $derived(card && !!description);
	/**
	 * Spread after `rest`, so each value keeps the consumer's own `aria-labelledby` or
	 * `aria-describedby`.
	 */
	const cardAria = $derived({
		'aria-labelledby':
			rest['aria-label'] || rest['aria-labelledby'] ? rest['aria-labelledby'] : `${uid}-label`,
		'aria-describedby': described
			? [`${uid}-description`, rest['aria-describedby']].filter(Boolean).join(' ')
			: rest['aria-describedby']
	});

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

{#snippet radio(aria?: Pick<HTMLInputAttributes, 'aria-labelledby' | 'aria-describedby'>)}
	<input
		bind:this={ref}
		{@attach resetWithForm}
		defaultChecked={group.initial === value}
		{...rest}
		{...aria}
		type="radio"
		class={segmented ? 'palta-segment-input' : ['palta-radio', !children && !card && className]}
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
{:else if card}
	<label class={['palta-radio-card', className]} data-slot="radio-group-item">
		{@render radio(cardAria)}
		<span class="palta-radio-card-text">
			<span id="{uid}-label" class="palta-radio-card-label" data-slot="radio-group-item-label">
				{@render children?.()}
			</span>
			{#if described}
				<span
					id="{uid}-description"
					class="palta-radio-card-description"
					data-slot="radio-group-item-description">{description}</span
				>
			{/if}
		</span>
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
