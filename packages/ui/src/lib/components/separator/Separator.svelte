<!--
@component
A hairline between blocks of content, or between controls in a row. It is decorative by default and
hidden from assistive technology; set `decorative={false}` when it divides content into groups,
which renders `role="separator"`.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './separator.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** `vertical` stretches to the height of its flex or grid row. */
		orientation?: 'horizontal' | 'vertical';
		/** Renders no role. With `false` it is a `separator` that screen readers announce. */
		decorative?: boolean;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		orientation = 'horizontal',
		decorative = true,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-separator', className]}
	data-slot="separator"
	data-orientation={orientation}
	role={decorative ? undefined : 'separator'}
	aria-orientation={!decorative && orientation === 'vertical' ? 'vertical' : undefined}
></div>
