<!--
@component
The bottom of the popover, as a `<div>`, placed last in `Popover.Content`: a row of actions at the
inline end that wraps when they do not fit, under a line that runs the content's full width.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './popover.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		/** The actions: the dismiss action first, the primary last. */
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-popover-footer', className]}
	data-slot="popover-footer"
>
	{@render children?.()}
</div>
