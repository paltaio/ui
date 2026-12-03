<!--
@component
A block of code in a `<pre><code>`, with a header holding the language label and a copy button.
Without a language, and unless the code collapses, the header with the copy button sits beside the
code. Long lines scroll sideways unless `wrap` is set; while the code overflows and every line
shows, the `<pre>` is a named tab stop so the keyboard can scroll it. With `collapse`, longer code
shows its first lines and the start of the next under a fade, and a button in the header shows the
rest. Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question,
a Callout or a bubble it draws no edge; its fill stays.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { findFrame, inBox } from '../../frame/frame.svelte.js';
	import Button from '../button/Button.svelte';
	import CopyButton from '../copy-button/CopyButton.svelte';
	import { splitLines } from './lines.js';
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
		/**
		 * Lines that show until the reader asks for the rest, rounded down. Off unless a finite
		 * number of 1 or more.
		 */
		collapse?: number | undefined;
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
		collapse,
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const frame = findFrame();
	const uid = $props.id();
	const preId = `palta-code-block-${uid}-pre`;
	let overflows = $state(false);
	const name = $derived(
		language ? config.messages.codeIn.replace('{language}', () => language) : config.messages.code
	);

	const limit = $derived(
		collapse !== undefined && Number.isFinite(collapse) ? Math.floor(collapse) : 0
	);
	const collapsing = $derived(limit >= 1);
	const count = $derived(collapsing ? splitLines(code, limit).count : 0);
	const collapsible = $derived(collapsing && count > limit);
	/** Whether the reader asked for every line. Kept while the block stays mounted. */
	let expanded = $state(false);
	const stop = $derived(overflows && (!collapsible || expanded));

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
	data-collapsible={collapsible ? '' : undefined}
	data-expanded={collapsible && expanded ? '' : undefined}
	style:--palta-code-block-lines={collapsing ? limit : undefined}
>
	{#if language || copy || collapsible}
		<div class="palta-code-block-header" data-slot="code-block-header">
			{#if language}
				<span class="palta-code-block-language" data-slot="code-block-language">{language}</span>
			{/if}
			{#if collapsible}
				<Button
					size="sm"
					variant="soft"
					class="palta-code-block-toggle"
					data-slot="code-block-toggle"
					aria-expanded={expanded}
					aria-controls={preId}
					onclick={() => (expanded = !expanded)}
				>
					<span class="palta-code-block-toggle-text" data-for="collapsed"
						>{config.messages.showAllLines.replace('{count}', () =>
							formatCount(count, config.locale)
						)}</span
					>
					<span class="palta-code-block-toggle-text" data-for="expanded"
						>{config.messages.showFewerLines}</span
					>
				</Button>
			{/if}
			{#if copy}
				<CopyButton value={code} class="palta-code-block-copy" />
			{/if}
		</div>
	{/if}
	{#snippet pre()}
		<!-- A tab stop while it overflows and every line shows, so the keyboard can scroll it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<pre
			{@attach watchOverflow}
			id={collapsing ? preId : undefined}
			class="palta-code-block-pre"
			data-slot="code-block-pre"
			role={stop ? 'region' : undefined}
			aria-label={stop ? name : undefined}
			tabindex={stop ? 0 : undefined}><code
				class="palta-code-block-code"
				data-slot="code-block-code"
				>{#if children}{@render children()}{:else}{code}{/if}</code
			></pre>
	{/snippet}
	{#if collapsing}
		<div class="palta-code-block-body" data-slot="code-block-body">{@render pre()}</div>
	{:else}
		{@render pre()}
	{/if}
</div>
