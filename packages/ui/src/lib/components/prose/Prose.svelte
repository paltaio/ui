<!--
@component
Typographic styles for rendered markdown or other HTML: paragraphs, headings, lists, links,
tables, quotes, inline code, and code blocks. The consumer sets the column width. A table or bare
`<pre>` wider than the column scrolls inside its own box and is a tab stop while it overflows.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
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
		// Observing again measures again, which covers content that changed inside a scroller.
		const observe = () => {
			resize.disconnect();
			for (const scroller of root.querySelectorAll(scrollers)) resize.observe(scroller);
		};
		const mutations = new MutationObserver(observe);
		mutations.observe(root, { childList: true, characterData: true, subtree: true });
		observe();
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
>
	{@render children?.()}
</div>
