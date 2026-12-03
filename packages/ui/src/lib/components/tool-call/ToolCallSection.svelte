<!--
@component
The labelled section behind `ToolCall.Input` and `ToolCall.Output`. Given `code`, it renders a
`CodeBlock` that shows the first `lines` lines, with a button in its header that shows the rest.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import Button from '../button/Button.svelte';
	import CodeBlock from '../code-block/CodeBlock.svelte';
	import { splitLines } from '../code-block/lines.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'children'> {
		part: 'input' | 'output';
		label: string;
		/** Sets `data-error` and colors the label with the danger color. */
		error?: boolean;
		/** Rendered in a `CodeBlock`, whose copy button copies all of it. */
		code?: string;
		/** Passed to the `CodeBlock`. */
		language?: string;
		/** Passed to the `CodeBlock`. */
		wrap?: boolean;
		/** Lines of `code` that show before the rest is hidden. Defaults to 16, at least 1. */
		lines?: number;
		/**
		 * Highlighted markup for the text it is given: once for the lines that show, once for the
		 * hidden rest.
		 */
		highlight?: Snippet<[string]>;
		/** Content that is not a code string, rendered when `code` is not set. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		part,
		label,
		error = false,
		code,
		language,
		wrap = false,
		lines = 16,
		highlight,
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const uid = $props.id();
	const labelId = `palta-tool-call-${uid}-label`;
	const restId = `palta-tool-call-${uid}-rest`;

	const limit = $derived(Math.max(1, Math.floor(lines)));
	const split = $derived(code === undefined ? undefined : { code, ...splitLines(code, limit) });
	const capped = $derived(split?.rest !== undefined);
	/** Whether the reader asked for every line. Kept while the section stays mounted. */
	let expanded = $state(false);

	const count = (value: number) => formatCount(value, config.locale);

	function found(node: HTMLElement) {
		// Fired by page search on a match in the hidden rest, before it shows the rest and scrolls
		// to the match.
		return on(node, 'beforematch', () => {
			expanded = true;
		});
	}
</script>

{#snippet text(value: string)}{#if highlight}{@render highlight(value)}{:else}{value}{/if}{/snippet}

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={labelId}
	class={['palta-tool-call-section', className]}
	data-slot="tool-call-{part}"
	data-error={error ? '' : undefined}
	data-capped={capped ? '' : undefined}
	data-expanded={capped && expanded ? '' : undefined}
>
	<div class="palta-tool-call-section-header" data-slot="tool-call-section-header">
		<span class="palta-tool-call-label" id={labelId} data-slot="tool-call-label">{label}</span>
		{#if split?.rest !== undefined}
			<Button
				size="sm"
				variant="ghost"
				class="palta-tool-call-show-all"
				data-slot="tool-call-show-all"
				aria-expanded={expanded ? 'true' : 'false'}
				aria-controls={restId}
				onclick={() => (expanded = !expanded)}
			>
				{expanded
					? config.messages.showFewerLines
					: config.messages.showAllLines.replace('{count}', count(split.count))}
			</Button>
		{/if}
	</div>
	{#if split}
		<CodeBlock code={split.code} {language} {wrap}>
			{#if split.rest !== undefined}{@render text(split.shown)}<span
					{@attach found}
					id={restId}
					class="palta-tool-call-rest"
					data-slot="tool-call-rest"
					hidden={expanded ? undefined : 'until-found'}>{@render text(split.rest)}</span
				>{:else}{@render text(split.shown)}{/if}
		</CodeBlock>
		{#if split.rest !== undefined && !expanded}
			<div class="palta-tool-call-more" data-slot="tool-call-more">
				{config.messages.showingLines
					.replace('{shown}', count(limit))
					.replace('{count}', count(split.count))}
			</div>
		{/if}
	{:else}
		{@render children?.()}
	{/if}
</div>
