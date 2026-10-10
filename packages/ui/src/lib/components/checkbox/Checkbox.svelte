<!--
@component
A native `<input type="checkbox">` drawn as a field box with a check mark, or a dash while
`indeterminate`. Attributes go to the `<input>`. A form reset puts back the first `checked`.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import '../input/input.css';
	import './checkbox.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		'type' | 'size' | 'checked' | 'indeterminate' | 'class' | 'children'
	> {
		/** Bindable. */
		checked?: boolean;
		/** Called when the user checks or unchecks the box. */
		onCheckedChange?: (checked: boolean) => void;
		/** Bindable. Draws a dash in place of the check mark; the user's next toggle clears it. */
		indeterminate?: boolean;
		/** Defaults to `md`, a 16px box; `sm` is 14px. */
		size?: 'sm' | 'md';
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		checked = $bindable(false),
		onCheckedChange,
		indeterminate = $bindable(false),
		size = 'md',
		class: className,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const initial = untrack(() => checked);
</script>

<input
	bind:this={ref}
	bind:checked
	bind:indeterminate
	defaultChecked={initial}
	{...rest}
	type="checkbox"
	class={['palta-checkbox', className]}
	data-slot="checkbox"
	data-size={size}
	onchange={(event) => {
		onchange?.(event);
		onCheckedChange?.(event.currentTarget.checked);
	}}
/>
