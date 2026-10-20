<!--
@component
The element behind `DropdownMenu.Content` and `DropdownMenu.SubContent`: a `role="menu"` panel
rendered into an overlay host, placed next to its trigger, that animates in and out.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { place, portal, presence } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import type { MenuState } from './dropdown-menu.svelte.js';
	import type { DropdownMenuAlign, DropdownMenuSide } from './types.js';
	import '../../overlay/list.css';
	import './dropdown-menu.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role'> {
		menu: MenuState;
		part: 'dropdown-menu-content' | 'dropdown-menu-sub-content';
		side: DropdownMenuSide;
		align: DropdownMenuAlign;
		sideOffset: number;
		duration: number | undefined;
		easing: string | undefined;
		to: HTMLElement | string | undefined;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		menu,
		part,
		side,
		align,
		sideOffset,
		duration,
		easing,
		to,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const host = getOverlayHost();

	let placed: { side: DropdownMenuSide; align: DropdownMenuAlign } | null = $state(null);

	// Focus moves in once the content is open in the DOM, also when it opens again while closing.
	$effect(() => {
		if (menu.open && menu.contentNode) untrack(() => menu.focusOnOpen());
	});

	const content = presence(
		() => menu.open,
		'palta-list-exit',
		(node) => {
			// Closed from outside, through `open`: focus inside goes back to the trigger, or to the element `finalFocus` returns.
			if (node.contains(document.activeElement)) menu.returnFocus();
		}
	);

	function position(node: HTMLElement) {
		const trigger = menu.triggerNode;
		if (!trigger) return;
		const stop = place(node, trigger, {
			side,
			align,
			sideOffset,
			// A submenu moves up by its padding, so its first item lines up with its trigger.
			alignOffset: menu.parent ? -parseFloat(getComputedStyle(node).paddingBlockStart) : 0,
			dir: menu.dir,
			onplace(placedSide, placedAlign) {
				placed = { side: placedSide, align: placedAlign };
			}
		});
		return () => {
			stop();
			placed = null;
		};
	}
</script>

{#if content.present}
	<div
		bind:this={ref}
		{...rest}
		{@attach portal(to, () => menu.parent?.contentNode?.parentElement ?? host?.())}
		{@attach position}
		{@attach content.attach}
		{@attach menu.attachContent}
		id={menu.contentId}
		role="menu"
		tabindex="-1"
		aria-labelledby={menu.triggerNode?.id || undefined}
		inert={!menu.open}
		class={['palta-list', 'palta-dropdown-menu-content', className]}
		data-slot={part}
		data-state={menu.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-floating-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-floating-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
