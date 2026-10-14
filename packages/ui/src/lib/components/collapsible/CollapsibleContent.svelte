<!--
@component
The part that opens and closes, animating its height.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import CollapsiblePanel from './CollapsiblePanel.svelte';
	import { getCollapsibleRoot } from './collapsible.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'hidden'> {
		/**
		 * Keeps closed content in the DOM, hidden until page search finds text in it. With `false`
		 * closed content is removed from the DOM, and state inside it resets on each open.
		 */
		hiddenUntilFound?: boolean;
		/**
		 * Milliseconds the height animates, opening and closing. Defaults to the panel duration.
		 * Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the height animation, opening and closing, such as
		 * `cubic-bezier(0.05, 0.7, 0.1, 1)`. Defaults to the standard easing.
		 */
		easing?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { ref = $bindable(null), ...rest }: Props = $props();

	const root = getCollapsibleRoot('Collapsible.Content');

	function mounted() {
		root.contentMounted = true;
		return () => {
			root.contentMounted = false;
		};
	}
</script>

<CollapsiblePanel
	bind:ref
	{...rest}
	{@attach mounted}
	id={root.contentId}
	open={root.open}
	disabled={root.disabled}
	onFound={() => root.reveal()}
/>
