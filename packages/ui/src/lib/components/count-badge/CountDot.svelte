<!--
@component
A dot that says something is new. Hidden from assistive technology: say what is new in the name
of the control or row it belongs to. Inside a `CountAnchor` it sits on the corner of an icon.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { CountDotTone } from './types.js';
	import './count-badge.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLSpanElement>,
		'class' | 'children' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-hidden'
	> {
		tone?: CountDotTone;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let { tone = 'neutral', class: className, ref = $bindable(null), ...rest }: Props = $props();
</script>

<span
	bind:this={ref}
	{...rest}
	class={['palta-count-dot', className]}
	data-slot="count-dot"
	data-tone={tone}
	aria-hidden="true"
></span>
