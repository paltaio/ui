<!--
@component
The popover's name, as an `<h2>`. The content is labelled by it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getPopover } from './popover.svelte.js';
	import './popover.css';

	interface Props extends Omit<HTMLAttributes<HTMLHeadingElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLHeadingElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const popover = getPopover('Popover.Title');

	function attach() {
		popover.titleMounted = true;
		return () => {
			popover.titleMounted = false;
		};
	}
</script>

<h2
	bind:this={ref}
	{...rest}
	{@attach attach}
	id={popover.titleId}
	class={['palta-popover-title', className]}
	data-slot="popover-title"
>
	{@render children?.()}
</h2>
