<!--
@component
A native `<input type="checkbox" role="switch">` drawn as a field track with a raised thumb that
springs between off and on. A press stretches the thumb toward the other side; dragging it past
the middle and letting go toggles it. `class` goes to the `<span>` around the input, other
attributes to the `<input>`. A form reset puts back the first `checked`.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { SwitchMotion } from './thumb.svelte.js';
	import '../input/input.css';
	import './switch.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		'type' | 'role' | 'size' | 'checked' | 'indeterminate' | 'class' | 'children'
	> {
		/** Bindable. */
		checked?: boolean;
		/** Called when the user turns the switch on or off. */
		onCheckedChange?: (checked: boolean) => void;
		/** Defaults to `md`, a 32 by 18px track; `sm` is 26 by 14px. */
		size?: 'sm' | 'md';
		/** Defaults to `rounded`, the corners of a Checkbox; `pill` is a round thumb in a pill track. */
		shape?: 'rounded' | 'pill';
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		checked = $bindable(false),
		onCheckedChange,
		size = 'md',
		shape = 'rounded',
		class: className,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const initial = untrack(() => checked);
	const motion = new SwitchMotion(() => checked);
</script>

<span
	{@attach motion.attachRoot}
	class={['palta-switch', className]}
	data-slot="switch"
	data-size={size}
	data-shape={shape}
	data-state={motion.shown ? 'checked' : 'unchecked'}
	data-pressed={motion.pressed ? '' : undefined}
	data-dragging={motion.drag === null ? undefined : ''}
	style:--palta-switch-at={motion.drag}
>
	<input
		bind:this={ref}
		bind:checked
		{@attach motion.attachInput}
		defaultChecked={initial}
		{...rest}
		type="checkbox"
		role="switch"
		aria-checked={checked}
		class="palta-switch-input"
		data-slot="switch-input"
		onchange={(event) => {
			onchange?.(event);
			onCheckedChange?.(event.currentTarget.checked);
		}}
	/>
</span>
