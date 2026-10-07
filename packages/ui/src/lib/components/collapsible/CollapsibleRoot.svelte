<!--
@component
Holds the open state of one collapsible section and connects its `Collapsible.Trigger` and
`Collapsible.Content`. Renders a `<div>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { CollapsibleRootState, setCollapsibleRoot } from './collapsible.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Bindable. */
		open?: boolean;
		/** Called when the trigger opens or closes the content, or page search opens it. */
		onOpenChange?: (open: boolean) => void;
		/** Keeps the open state as it is: the trigger is disabled and page search skips the content. */
		disabled?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		open = $bindable(false),
		onOpenChange,
		disabled = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const root = new CollapsibleRootState(
		{
			get open() {
				return open;
			},
			setOpen(value) {
				if (open === value) return;
				open = value;
				onOpenChange?.(value);
			},
			get disabled() {
				return disabled;
			}
		},
		`palta-collapsible-${uid}`
	);
	setCollapsibleRoot(root);
</script>

<div
	bind:this={ref}
	{...rest}
	class={className}
	data-slot="collapsible"
	data-state={open ? 'open' : 'closed'}
	data-disabled={disabled ? '' : undefined}
>
	{@render children?.()}
</div>
