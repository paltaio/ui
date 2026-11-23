<!--
@component
The part of the dialog that scrolls, a vertical `ScrollArea` that takes the height the header and
the footer leave; a line parts it from each of them. Unless `focusable` is set, its scroller is a
tab stop only while the content overflows and holds no tab stop of its own.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { focusableSelector, inTabOrder } from '../../focus/tabbable.js';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { getDialogRoot } from './dialog.svelte.js';
	import './dialog.css';

	type Props = Omit<ComponentProps<typeof ScrollArea>, 'orientation' | 'fade' | 'reveal'>;

	let {
		focusable,
		class: className,
		ref = $bindable(null),
		viewportRef = $bindable(null),
		...rest
	}: Props = $props();

	const root = getDialogRoot('Dialog.Body');
	/** Whether the content holds an element that Tab stops on. Read from the DOM as it changes. */
	let holdsTabbable = $state(false);

	function attach(node: HTMLElement) {
		const check = () => {
			const viewport = node.querySelector(':scope > [data-slot="scroll-area-viewport"]');
			holdsTabbable = [...node.querySelectorAll<HTMLElement>(focusableSelector)].some(
				(element) => element !== viewport && inTabOrder(element)
			);
		};
		check();
		const observer = new MutationObserver(check);
		observer.observe(node, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['disabled', 'href', 'tabindex', 'contenteditable', 'type', 'controls']
		});
		return () => observer.disconnect();
	}
</script>

<ScrollArea
	bind:ref
	bind:viewportRef
	{...rest}
	{@attach root.attachPart('body')}
	{@attach attach}
	focusable={focusable ?? !holdsTabbable}
	orientation="vertical"
	class={['palta-dialog-body', className]}
	data-slot="dialog-body"
/>
