<!--
@component
The bottom of the dialog, as a `<div>`: a row of actions at the inline end that wraps when they do
not fit, after the optional `start` snippet at the inline start. With `start`, the actions are laid
out as a group of their own. It stays in view while `Dialog.Body` scrolls.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getDialogRoot } from './dialog.svelte.js';
	import './dialog.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		/** The actions: the dismiss action first, the primary last. */
		children?: Snippet;
		/** Rendered first, at the inline start: an action outside the pair, or a note on it. */
		start?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, start, ref = $bindable(null), ...rest }: Props = $props();

	const root = getDialogRoot('Dialog.Footer');
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach root.attachPart('footer')}
	class={['palta-dialog-footer', className]}
	data-slot="dialog-footer"
>
	{#if start}
		<div class="palta-dialog-footer-start" data-slot="dialog-footer-start">{@render start()}</div>
	{/if}
	<!-- Always rendered, so a start that comes and goes does not mount the actions again. -->
	<div class="palta-dialog-footer-actions" data-slot="dialog-footer-actions">
		{@render children?.()}
	</div>
</div>
