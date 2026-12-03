<!--
@component
Typographic styles for rendered markdown or other HTML: paragraphs, headings, lists, links,
tables, quotes, inline code, and code blocks. At `default` and `small` the consumer sets the column
width; at `document` it is at most `--palta-prose-measure` wide, `--palta-measure-prose` by
default. A table or bare `<pre>` wider than the column scrolls inside its own box and is a tab stop
while it overflows.
Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question, a
Callout or a bubble a bare `<pre>` draws no edge; its fill stays.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findFrame, inBox } from '../../frame/frame.svelte.js';
	import type { ProseSize } from './types.js';
	import './prose.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Defaults to `default`. */
		size?: ProseSize;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		size = 'default',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const frame = findFrame();
	const scrollers = 'table:not([data-slot]), pre:not([data-slot])';

	/**
	 * Puts each table and bare `<pre>` in the tab order while its content overflows, so the
	 * keyboard can scroll it in browsers that do not focus scroll containers on their own. The
	 * children can change at any time, for example while a rendered answer streams in.
	 */
	function tabbableScrollers(root: HTMLElement) {
		// Only a tabindex set here is removed again; one in the content stays as it is.
		const added = new WeakSet<Element>();
		const resize = new ResizeObserver((entries) => {
			for (const { target } of entries) {
				const overflows =
					target.scrollWidth > target.clientWidth || target.scrollHeight > target.clientHeight;
				if (overflows && !target.hasAttribute('tabindex')) {
					target.setAttribute('tabindex', '0');
					added.add(target);
				} else if (!overflows && added.delete(target)) {
					target.removeAttribute('tabindex');
				}
			}
		});
		// The scrollers in a node, the node included.
		const within = (node: Node): Element[] =>
			node instanceof Element
				? [...(node.matches(scrollers) ? [node] : []), ...node.querySelectorAll(scrollers)]
				: [];
		// Observing again measures again on the next frame.
		const remeasure = (el: Element) => {
			resize.unobserve(el);
			if (root.contains(el)) resize.observe(el);
		};
		// A scroller does not resize when its content grows past its edge, so a change inside one
		// measures it and each scroller around it again. A change outside every scroller measures
		// nothing.
		const mutations = new MutationObserver((records) => {
			for (const { target, addedNodes, removedNodes } of records) {
				for (const node of removedNodes) within(node).forEach((el) => resize.unobserve(el));
				for (const node of addedNodes) within(node).forEach(remeasure);
				const parent = target instanceof Element ? target : target.parentElement;
				let el = parent?.closest(scrollers);
				while (el && root.contains(el)) {
					remeasure(el);
					el = el.parentElement?.closest(scrollers);
				}
			}
		});
		mutations.observe(root, { childList: true, characterData: true, subtree: true });
		for (const el of within(root)) resize.observe(el);
		return () => {
			mutations.disconnect();
			resize.disconnect();
		};
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach tabbableScrollers}
	class={['palta-prose', className]}
	data-slot="prose"
	data-size={size}
	data-framed={inBox(frame()) ? '' : undefined}
>
	{@render children?.()}
</div>
