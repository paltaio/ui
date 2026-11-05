<!--
@component
The divider between two panels of a `Resizable.Group`, with `role="separator"`. It resizes the panel
beside it that has a `defaultSize`: by drag, by the arrow keys, Home, and End, and back to the default
size by double-click. Enter collapses and expands a collapsible panel.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { collapseFade, getResizableGroup, ResizableHandleState } from './resizable.svelte.js';
	import type { ResizableGrip } from './types.js';
	import './resizable.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'role' | 'tabindex'
	> {
		/**
		 * A grip of dots centered on the line, shown only while the panel is open. `off` renders none,
		 * and `always` shows it. `near` shows it while the pointer is within 24px of the line, the
		 * handle has keyboard focus, or a drag is on, and all the time where the primary pointer is
		 * coarse.
		 */
		grip?: ResizableGrip;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let { grip = 'off', class: className, ref = $bindable(null), ...rest }: Props = $props();

	const group = getResizableGroup('Resizable.Handle');
	const config = getConfig();
	const handle = new ResizableHandleState(group);
	onDestroy(group.add(handle));
	const panel = $derived(handle.panel);
	const value = $derived(panel && (panel.collapsed ? panel.collapsedSize : panel.size));
	const max = $derived(
		panel && (panel.maxSize === Infinity ? group.length || undefined : panel.maxSize)
	);
	const text = $derived.by(() => {
		if (!panel || value === null) return undefined;
		if (panel.collapsed) return config.messages.collapsed;
		const size = formatCount(value, config.locale);
		return (panel.unit === '%' ? config.messages.percent : config.messages.pixels).replace(
			'{size}',
			size
		);
	});
	/**
	 * Collapsed at the outer edge of the group, the line gives way to the edge of the container. A
	 * collapsed panel that a drag shows open has left the edge, and its line and pill ride with it.
	 */
	const offEdge = $derived(panel?.override != null && panel.override >= 0.5);
	const edge = $derived(
		panel?.shownCollapsed && panel.outer && !offEdge ? (handle.before ? 'start' : 'end') : undefined
	);

	let near = $state(false);

	/**
	 * Tracks whether the pointer is within 24px of the line, from the pointer moves over the group. An
	 * element over the panels would take the presses, clicks, and text selection meant for their
	 * content beside the line.
	 */
	function proximity(node: HTMLElement) {
		const area = node.parentElement;
		if (!area) return;
		const off = [
			on(area, 'pointermove', (event) => {
				const rect = node.getBoundingClientRect();
				const [at, start, end] = group.vertical
					? [event.clientY, rect.top, rect.bottom]
					: [event.clientX, rect.left, rect.right];
				near = at >= start - 24 && at <= end + 24;
			}),
			on(area, 'pointerleave', () => (near = false))
		];
		return () => {
			for (const stop of off) stop();
			near = false;
		};
	}
</script>

<!-- A panel in a sheet is out of the group, and so is its handle. -->
{#if !panel?.sheet}
	<!-- A focusable separator is a splitter, which the keys move. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={ref}
		aria-label={panel ? config.messages.resizePanel : undefined}
		{...rest}
		{@attach handle.attach}
		{@attach grip === 'near' && proximity}
		role="separator"
		tabindex={panel ? 0 : undefined}
		aria-orientation={group.vertical ? 'horizontal' : 'vertical'}
		aria-controls={panel?.id}
		aria-valuenow={value ?? undefined}
		aria-valuemin={panel ? (panel.collapsible ? panel.collapsedSize : panel.minSize) : undefined}
		aria-valuemax={max}
		aria-valuetext={text}
		class={['palta-resizable-handle', className]}
		data-slot="resizable-handle"
		data-dragging={handle.dragging ? '' : undefined}
		data-pointer={handle.pressed ? '' : undefined}
		data-edge={edge}
		data-collapsed={panel?.shownCollapsed ? '' : undefined}
		data-fading={handle.line === null ? undefined : ''}
		data-grip={grip === 'off' ? undefined : grip}
		data-near={near ? '' : undefined}
		style:--palta-resizable-progress={handle.progress || undefined}
		style:--palta-resizable-line={handle.line ?? undefined}
		style:--palta-resizable-duration={panel?.duration === undefined
			? undefined
			: `${panel.duration}ms`}
		style:--palta-resizable-fade-delay={collapseFade.delay}
		style:--palta-resizable-fade-length={collapseFade.length}
	>
		{#if grip !== 'off'}
			<span class="palta-resizable-grip" data-slot="resizable-grip" aria-hidden="true"></span>
		{/if}
		{#if panel}
			<span class="palta-resizable-ring" data-slot="resizable-ring" aria-hidden="true"></span>
		{/if}
	</div>
{/if}
