<!--
@component
The element behind `DropdownMenu.Content` and `DropdownMenu.SubContent`: a `role="menu"` panel
rendered into an overlay host, placed next to its trigger, that animates in and out.
-->
<script lang="ts">
	import {
		autoUpdate,
		computePosition,
		flip,
		limitShift,
		offset,
		platform,
		shift,
		size,
		type Placement
	} from '@floating-ui/dom';
	import { onMount, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getOverlayHost } from '../../overlay/host.js';
	import { layoutReference } from '../../overlay/layout-reference.js';
	import type { MenuState } from './dropdown-menu.svelte.js';
	import type { DropdownMenuAlign, DropdownMenuSide } from './types.js';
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

	/** Space kept between the content and the edges of the viewport, in pixels. */
	const collisionPadding = 8;

	const host = getOverlayHost();

	let mounted = $state(false);
	let phase: 'open' | 'closing' | 'closed' = $state('closed');
	let placed: { side: DropdownMenuSide; align: DropdownMenuAlign } | null = $state(null);
	const present = $derived(mounted && (menu.open || phase !== 'closed'));

	onMount(() => {
		mounted = true;
	});

	// Focus moves in once the content is open in the DOM, also when it opens again while closing.
	$effect(() => {
		if (menu.open && menu.contentNode) untrack(() => menu.focusOnOpen());
	});

	// Stays mounted after closing until its exit transition ends. The phase is still `open` when the
	// menu closes, so the content is in the DOM when the closed state starts the transition.
	let exit = 0;
	$effect(() => {
		const open = menu.open;
		untrack(() => {
			exit++;
			const node = ref;
			if (open || phase !== 'open' || !node) {
				phase = open ? 'open' : 'closed';
				return;
			}
			// Closed from outside, through `open`: focus inside goes back to the trigger.
			if (node.contains(document.activeElement)) menu.triggerNode?.focus();
			phase = 'closing';
			const current = exit;
			Promise.allSettled(node.getAnimations().map((animation) => animation.finished)).then(() => {
				if (current === exit) phase = 'closed';
			});
		});
	});

	function portal(node: HTMLElement) {
		const target =
			to === undefined
				? (menu.parent?.contentNode?.parentElement ?? host?.())
				: typeof to === 'string'
					? document.querySelector(to)
					: to;
		(target ?? document.body).append(node);
		// An unmounting ancestor removes only the nodes still inside its own range.
		return () => node.remove();
	}

	/**
	 * The transform origin: on the side toward the trigger, and along it at the edge the content is
	 * aligned by, so that edge holds still while the content scales. It is an edge of the content
	 * itself, so it also holds still after `shift` has moved the content off the trigger's edge.
	 */
	function origin(placedSide: DropdownMenuSide, placedAlign: DropdownMenuAlign, rtl: boolean) {
		const along = placedAlign === 'center' ? '50%' : placedAlign === 'start' ? '0' : '100%';
		if (placedSide === 'top' || placedSide === 'bottom') {
			const x = placedAlign === 'center' || !rtl ? along : along === '0' ? '100%' : '0';
			return `${x} ${placedSide === 'bottom' ? '0' : '100%'}`;
		}
		return `${placedSide === 'right' ? '0' : '100%'} ${along}`;
	}

	function position(node: HTMLElement) {
		const trigger = menu.triggerNode;
		if (!trigger) return;
		// The trigger's box before transforms, so a pressed trigger's scale does not move the content.
		const reference = layoutReference(trigger);
		const placement = (align === 'center' ? side : `${side}-${align}`) as Placement;
		const rtl = menu.dir === 'rtl';
		// A submenu moves up by its padding, so its first item lines up with its trigger.
		const alignmentAxis = menu.parent ? -parseFloat(getComputedStyle(node).paddingBlockStart) : 0;
		const middleware = [
			offset({ mainAxis: sideOffset, alignmentAxis }),
			flip({ padding: collisionPadding }),
			shift({ padding: collisionPadding, limiter: limitShift() }),
			size({
				padding: collisionPadding,
				apply({ availableWidth, availableHeight, rects }) {
					node.style.setProperty('--palta-dropdown-menu-available-width', `${availableWidth}px`);
					node.style.setProperty('--palta-dropdown-menu-available-height', `${availableHeight}px`);
					node.style.setProperty(
						'--palta-dropdown-menu-trigger-width',
						`${rects.reference.width}px`
					);
				}
			})
		];
		let active = true;
		const stop = autoUpdate(reference, node, () => {
			computePosition(reference, node, {
				placement,
				strategy: 'fixed',
				middleware,
				platform: { ...platform, isRTL: () => rtl }
			}).then((result) => {
				if (!active) return;
				node.style.left = `${result.x}px`;
				node.style.top = `${result.y}px`;
				const [placedSide, placedAlign = 'center'] = result.placement.split('-') as [
					DropdownMenuSide,
					DropdownMenuAlign?
				];
				node.style.transformOrigin = origin(placedSide, placedAlign, rtl);
				placed = { side: placedSide, align: placedAlign };
			});
		});
		return () => {
			active = false;
			stop();
			placed = null;
		};
	}
</script>

{#if present}
	<div
		bind:this={ref}
		{...rest}
		{@attach portal}
		{@attach position}
		{@attach menu.attachContent}
		id={menu.contentId}
		role="menu"
		tabindex="-1"
		aria-labelledby={menu.triggerNode?.id || undefined}
		inert={!menu.open}
		class={['palta-dropdown-menu-content', className]}
		data-slot={part}
		data-state={menu.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-dropdown-menu-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-dropdown-menu-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
