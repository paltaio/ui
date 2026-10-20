<!--
@component
A composer value as read-only text, for a sent message: line breaks and runs of spaces as typed,
and each label through `label`, a `Label` by default. A label's `href` other than `http:`,
`https:` or `mailto:` is left out, so the label renders as text.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import Label from './Label.svelte';
	import { isSafeHref, type ComposerValue, type LabelValue } from './value.js';
	import './label.css';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
		value: ComposerValue;
		/** Renders one label. Defaults to a `Label` with its text and `href`. */
		label?: Snippet<[LabelValue]>;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let { value, label, class: className, ref = $bindable(null), ...rest }: Props = $props();

	const checked = (piece: LabelValue): LabelValue =>
		piece.href === undefined || isSafeHref(piece.href) ? piece : { ...piece, href: undefined };
</script>

{#snippet fallback(piece: LabelValue)}<Label text={piece.text} href={piece.href} />{/snippet}

<span bind:this={ref} {...rest} class={['palta-label-text', className]} data-slot="label-text"
	>{#each value.pieces as piece, index (index)}{#if typeof piece === 'string'}{piece}{:else}{@render (
				label ?? fallback
			)(checked(piece))}{/if}{/each}</span
>
