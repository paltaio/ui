<!--
@component
A `<button type="button">` of a `ToggleGroup.Root`, with `aria-pressed` while its `value` is on.
Children are the label and, when wanted, a count; a `<span>` around the label lets it end in an
ellipsis when space runs short. With `icon` and no children the item is square and needs an
`aria-label`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import { getToggleGroup } from './context.js';
	import './segment.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'type' | 'value' | 'disabled' | 'tabindex' | 'aria-pressed' | 'class' | 'children'
	> {
		/** The value the group holds in `value` while this item is on. */
		value: string;
		disabled?: boolean;
		/** Shown before the children. */
		icon?: IconData;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLButtonElement | null;
	}

	let {
		value,
		disabled = false,
		icon,
		children,
		class: className,
		ref = $bindable(null),
		onclick,
		...rest
	}: Props = $props();

	const group = getToggleGroup('ToggleGroup.Item');
	const inactive = $derived(group.disabled || disabled);
	const pressed = $derived(group.pressed(value));
	const iconOnly = $derived(icon !== undefined && children === undefined);
	/** Before the group knows its items, as in the server render, every item is a Tab stop. */
	const tabindex = $derived(group.stop === undefined || group.stop === value ? 0 : -1);

	if (DEV) {
		$effect(() => {
			if (iconOnly && !rest['aria-label'] && !rest['aria-labelledby'])
				console.warn('ToggleGroup.Item: an icon-only item needs aria-label or aria-labelledby');
		});
	}

	let node: HTMLButtonElement | null = null;
	$effect(() =>
		group.register({
			get value() {
				return value;
			},
			get disabled() {
				return inactive;
			},
			get node() {
				return node;
			}
		})
	);

	function capture(element: HTMLButtonElement) {
		node = element;
	}
</script>

<button
	bind:this={ref}
	{@attach capture}
	{...rest}
	type="button"
	class={['palta-segment', 'palta-toggle-group-item', className]}
	data-slot="toggle-group-item"
	data-icon-only={iconOnly ? '' : undefined}
	data-disabled={inactive ? '' : undefined}
	aria-pressed={pressed ? 'true' : 'false'}
	{tabindex}
	disabled={inactive}
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) group.toggle(value);
	}}
>
	<span class="palta-segment-hit" data-slot="toggle-group-item-hit" aria-hidden="true"></span>
	{#if icon}
		<Icon {icon} />
	{/if}
	{@render children?.()}
</button>
