<!--
@component
A sentence or two about what the popover holds, as a `<p>`. The content is described by it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getPopover } from './popover.svelte.js';
	import './popover.css';

	interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLParagraphElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const popover = getPopover('Popover.Description');

	function attach() {
		popover.descriptionMounted = true;
		return () => {
			popover.descriptionMounted = false;
		};
	}
</script>

<p
	bind:this={ref}
	{...rest}
	{@attach attach}
	id={popover.descriptionId}
	class={['palta-popover-description', className]}
	data-slot="popover-description"
>
	{@render children?.()}
</p>
