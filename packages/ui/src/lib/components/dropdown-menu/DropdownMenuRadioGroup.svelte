<!--
@component
A set of `DropdownMenu.RadioItem`s of which one is checked, with `role="group"`. A
`DropdownMenu.Label` inside names it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { MenuGroupState, setMenuGroup, setRadioGroup } from './dropdown-menu.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		/** Bindable. The value of the checked item. */
		value?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(''),
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const group = setMenuGroup(new MenuGroupState());
	setRadioGroup({
		group,
		get value() {
			return value;
		},
		set value(next) {
			value = next;
		}
	});
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={group.labelId}
	class={className}
	data-slot="dropdown-menu-radio-group"
>
	{@render children?.()}
</div>
