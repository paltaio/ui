<!--
@component
A block of code in a `<pre><code>`, with a header holding the language label and a copy button.
Without a language, the header with the copy button sits beside the code. Long lines scroll
sideways unless `wrap` is set; while the code overflows, the `<pre>` is a named tab stop so the
keyboard can scroll it. Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a
ToolCall, a Question, a Callout or a bubble it draws no edge; its fill stays.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { findFrame, inBox } from '../../frame/frame.svelte.js';
	import CopyButton from '../copy-button/CopyButton.svelte';
	import './code-block.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** The code. The copy button copies it, and it renders when there are no children. */
		code: string;
		/** Label in the header, and part of the name of the scrolling `<pre>`. */
		language?: string | undefined;
		/** Wraps long lines instead of scrolling them. */
		wrap?: boolean;
		/** Shows the copy button. Defaults to `true`. */
		copy?: boolean;
		/** Highlighted markup of `code`, rendered in its place. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		code,
		language,
		wrap = false,
		copy = true,
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const frame = findFrame();
	let overflows = $state(false);
	const name = $derived(
		language ? config.messages.codeIn.replace('{language}', () => language) : config.messages.code
	);

	/** Tracks whether the code is larger than the `<pre>`, as either one resizes. */
	function watchOverflow(pre: HTMLElement) {
		const measure = () => {
			overflows = pre.scrollWidth > pre.clientWidth || pre.scrollHeight > pre.clientHeight;
		};
		const observer = new ResizeObserver(measure);
		observer.observe(pre);
		for (const child of pre.children) observer.observe(child);
		return () => observer.disconnect();
	}
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-code-block', className]}
	data-slot="code-block"
	data-language={language || undefined}
	data-wrap={wrap ? '' : undefined}
	data-framed={inBox(frame()) ? '' : undefined}
>
	{#if language || copy}
		<div class="palta-code-block-header" data-slot="code-block-header">
			{#if language}
				<span class="palta-code-block-language" data-slot="code-block-language">{language}</span>
			{/if}
			{#if copy}
				<CopyButton value={code} class="palta-code-block-copy" />
			{/if}
		</div>
	{/if}
	<!-- A tab stop while it overflows, so the keyboard can scroll it. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<pre
		{@attach watchOverflow}
		class="palta-code-block-pre"
		data-slot="code-block-pre"
		role={overflows ? 'region' : undefined}
		aria-label={overflows ? name : undefined}
		tabindex={overflows ? 0 : undefined}><code
			class="palta-code-block-code"
			data-slot="code-block-code"
			>{#if children}{@render children()}{:else}{code}{/if}</code
		></pre>
</div>
