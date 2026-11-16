<!--
@component
Holds the open state of one hover card and connects its parts. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { HoverCardState, setHoverCard } from './hover-card.svelte.js';

	interface Props {
		/** Called once for each open and each close of the card. */
		onOpenChange?: (open: boolean) => void;
		children?: Snippet;
	}

	let { onOpenChange, children }: Props = $props();

	const uid = $props.id();
	const card = new HoverCardState(`palta-hover-card-${uid}`, (open) => onOpenChange?.(open));
	setHoverCard(card);

	$effect(() => {
		if (card.open) return card.listen();
	});

	$effect(() => () => card.destroy());
</script>

{@render children?.()}
