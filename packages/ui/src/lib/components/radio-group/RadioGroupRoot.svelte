<!--
@component
A `role="radiogroup"` element around `RadioGroup.Item`s, native radios that share one `name`. The
arrow keys, Tab, and Space work as on any radio group. Spread a `Field`'s `props` onto it: the
group takes the Field label as its name. A form reset puts back the first `value`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setRadioGroup } from './context.js';
	import type { RadioGroupOrientation } from './types.js';
	import './radio-group.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** Bindable. The `value` of the checked item, or `undefined` while none is. */
		value?: string;
		/** Called when the user checks an item. */
		onValueChange?: (value: string) => void;
		/** The name the radios submit with the form under. Generated when absent. */
		name?: string;
		/** Blocks the form submit while no item is checked. */
		required?: boolean;
		/** Disables every item. */
		disabled?: boolean;
		/** Defaults to `vertical`. */
		orientation?: RadioGroupOrientation;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(),
		onValueChange,
		name,
		required = false,
		disabled = false,
		orientation = 'vertical',
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const initial = untrack(() => value);
	const uid = $props.id();

	setRadioGroup({
		get value() {
			return value;
		},
		initial,
		get name() {
			return name ?? `palta-radio-group-${uid}`;
		},
		get required() {
			return required;
		},
		get disabled() {
			return disabled;
		},
		select(next) {
			value = next;
			onValueChange?.(next);
		},
		reset() {
			value = initial;
		}
	});
</script>

<div
	bind:this={ref}
	{...rest}
	role="radiogroup"
	aria-required={required ? 'true' : undefined}
	class={['palta-radio-group', className]}
	data-slot="radio-group"
	data-orientation={orientation}
>
	{@render children?.()}
</div>
