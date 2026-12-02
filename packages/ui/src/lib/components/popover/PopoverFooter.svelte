<!--
@component
The bottom of the popover, as a `<div>`, placed last in `Popover.Content`: a row of actions at the
inline end that wraps when they do not fit, after the optional `start` snippet at the inline start,
under a line that runs the content's full width. With `start`, the actions are laid out as a group
of their own. It stays at the bottom of the panel while the content above it scrolls.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './popover.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		/** The actions: the dismiss action first, the primary last. */
		children?: Snippet;
		/** Rendered first, at the inline start: an action outside the pair, or a note on it. */
		start?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, start, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-popover-footer', className]}
	data-slot="popover-footer"
>
	{#if start}
		<div class="palta-popover-footer-start" data-slot="popover-footer-start">{@render start()}</div>
	{/if}
	<!-- Always rendered, so a start that comes and goes does not mount the actions again. -->
	<div class="palta-popover-footer-actions" data-slot="popover-footer-actions">
		{@render children?.()}
	</div>
</div>
