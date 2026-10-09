<!--
@component
One panel of a `Resizable.Group`. With `defaultSize` it keeps a size of its own, which the
`Resizable.Handle` beside it changes; without one it fills the space the other panels leave. With
`sheet` it renders as a sheet from the end edge instead, while `sheetOpen` is true.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { onDestroy, tick, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import * as Dialog from '../dialog/index.js';
	import { getResizableGroup, ResizablePanelState } from './resizable.svelte.js';
	import type { ResizableState, ResizableUnit } from './types.js';
	import './resizable.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/**
		 * The size the panel starts at, and that a double-click on its handle restores. Without it
		 * the panel fills the space left.
		 */
		defaultSize?: number;
		/** Bindable. The size, in `unit`. It holds while the panel is collapsed. */
		size?: number;
		/** Called when a drag ends, a key, or a double-click changes the size. */
		onSizeChange?: (size: number) => void;
		/** The smallest size, in `unit`. A panel that fills stops shrinking here too. */
		minSize?: number;
		/** The largest size, in `unit`. */
		maxSize?: number;
		/** The unit of the sizes: pixels, or percent of the group. */
		unit?: ResizableUnit;
		/**
		 * Lets a drag past halfway from `collapsedSize` to the minimum, and Enter on the handle,
		 * collapse the panel.
		 */
		collapsible?: boolean;
		/** Bindable. Collapsed to `collapsedSize`. */
		collapsed?: boolean;
		/**
		 * The size while collapsed, in `unit`, below `minSize`. The content keeps its own layout and
		 * the panel clips it, so a header at its start stays in view and in use.
		 */
		collapsedSize?: number;
		/** Called when a drag, Enter, Home, End, an arrow key, or a double-click collapses or expands it. */
		onCollapsedChange?: (collapsed: boolean) => void;
		/**
		 * Bindable, read-only. What the panel is doing: `expanded` or `collapsed` at rest,
		 * `expanding` or `collapsing` while it animates, `resizing` while a drag moves it, and
		 * `peeking` while a drag pulls it out of collapsed short of the expand point. A value set from
		 * outside is put back.
		 */
		state?: ResizableState;
		/** Called on every change of `state`, including the end of an animation. */
		onStateChange?: (state: ResizableState) => void;
		/**
		 * Milliseconds the panel takes to expand, which scales its springs, and the sheet's slide.
		 * Defaults to the panel duration. Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of collapsing and expanding, such as `ease-out`, in place of the
		 * springs, and of the sheet's slide. A drag keeps its springs.
		 */
		easing?: string;
		/** Renders the panel as a sheet from the end edge, outside the group. */
		sheet?: boolean;
		/** Bindable. Whether the sheet is open. */
		sheetOpen?: boolean;
		/** Called when Escape or the backdrop closes the sheet, or `sheet` turns off while it is open. */
		onSheetOpenChange?: (open: boolean) => void;
		/** Names the sheet. Defaults to the `panel` message. */
		label?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		defaultSize,
		size = $bindable(),
		onSizeChange,
		minSize = 0,
		maxSize,
		unit = '%',
		collapsible = false,
		collapsed = $bindable(false),
		collapsedSize = 0,
		onCollapsedChange,
		state = $bindable(),
		onStateChange,
		duration,
		easing,
		sheet = false,
		sheetOpen = $bindable(false),
		onSheetOpenChange,
		label,
		id,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const group = getResizableGroup('Resizable.Panel');
	const config = getConfig();
	const panelId = $derived(id ?? `palta-resizable-${uid}`);

	const panel = new ResizablePanelState(group, {
		get id() {
			return panelId;
		},
		get defaultSize() {
			return defaultSize;
		},
		get size() {
			return size;
		},
		get minSize() {
			return minSize;
		},
		get maxSize() {
			return maxSize;
		},
		get unit() {
			return unit;
		},
		get collapsible() {
			return collapsible;
		},
		get collapsed() {
			return collapsed;
		},
		get collapsedSize() {
			return collapsedSize;
		},
		get sheet() {
			return sheet;
		},
		get duration() {
			return duration;
		},
		get easing() {
			return easing;
		},
		set(next) {
			if (next.size !== panel.size) size = next.size;
			if (next.collapsed !== panel.collapsed) collapsed = next.collapsed;
		},
		notify(previous) {
			if (panel.size !== previous.size) onSizeChange?.(panel.size);
			if (panel.collapsed !== previous.collapsed) onCollapsedChange?.(panel.collapsed);
		},
		setState(next) {
			state = next;
			onStateChange?.(next);
		}
	});
	onDestroy(group.add(panel));
	state = panel.state;

	// The panel alone writes `state`, so the binding stays true to it.
	$effect.pre(() => {
		if (state === panel.state) return;
		if (DEV) {
			console.warn(`Resizable.Panel: state is read-only; ${state} set from outside is ignored`);
		}
		state = panel.state;
	});

	function setSheetOpen(open: boolean) {
		if (sheetOpen === open) return;
		sheetOpen = open;
		onSheetOpenChange?.(open);
	}

	// Leaving the sheet layout closes the sheet. The parent owns `sheetOpen` and hears about the
	// close through `onSheetOpenChange`, which a value derived here would not reach.
	$effect(() => {
		if (!sheet) untrack(() => setSheetOpen(false));
	});

	// Collapsing and expanding animate, from any cause but a drag, and a new size set while the
	// panel animates turns the animation toward it. The length before the change is read here,
	// before the DOM updates, and the animation starts once it has. A drag reports its own states;
	// any other change that does not animate leaves the panel at rest.
	let wasCollapsed = untrack(() => panel.collapsed);
	let wasSize = untrack(() => panel.size);
	$effect.pre(() => {
		const collapsedNow = panel.collapsed;
		const sizeNow = panel.size;
		untrack(() => {
			const turned = collapsedNow !== wasCollapsed || (sizeNow !== wasSize && panel.animating);
			wasCollapsed = collapsedNow;
			wasSize = sizeNow;
			const from = turned ? panel.measure() : null;
			if (from !== null) tick().then(() => panel.animate(from));
			else if (!panel.dragging && !panel.animating) panel.rest();
		});
	});

	if (DEV) {
		$effect(() => {
			const max = maxSize ?? (unit === '%' ? 100 : Infinity);
			if (minSize > max) {
				console.warn(
					`Resizable.Panel: minSize ${minSize} is above maxSize ${max}; the panel keeps minSize`
				);
			} else if (defaultSize !== undefined && (defaultSize < minSize || defaultSize > max)) {
				console.warn(
					`Resizable.Panel: defaultSize ${defaultSize} is outside minSize ${minSize} and maxSize ${max}; the panel starts at the nearest of the two`
				);
			}
			if (collapsible && collapsedSize > 0 && collapsedSize >= minSize) {
				console.warn(
					`Resizable.Panel: collapsedSize ${collapsedSize} is not below minSize ${minSize}; the panel collapses to 0`
				);
			}
		});
	}

	function attach(node: HTMLElement) {
		panel.element = node;
		group.order();
		return () => {
			if (panel.element === node) panel.element = null;
		};
	}

	// A drag shows its own pixels, and neither shrinks nor holds to the minimum while it does.
	const basis = $derived(
		panel.override !== null
			? `0 0 ${panel.override}px`
			: panel.sized
				? `0 1 ${panel.collapsed ? panel.collapsedSize : panel.size}${unit}`
				: undefined
	);
	/**
	 * The minimum a panel that fills keeps in CSS. A panel with a size keeps its minimum through its
	 * size, so in a group too small for every minimum it gives way and the panels that fill do not.
	 */
	const minimum = $derived(
		panel.sized || panel.collapsed || group.dragging ? undefined : `${minSize}${unit}`
	);
	/**
	 * Collapsed to a strip, the content takes its natural length and the panel clips it. It stays
	 * at the panel's start throughout, so the strip shows the start of the content.
	 */
	const strip = $derived(panel.collapsedSize > 0);
	const contentFlex = $derived(
		sheet
			? undefined
			: panel.frozen !== null
				? `0 0 ${panel.frozen}px`
				: strip && panel.shownCollapsed
					? 'none'
					: undefined
	);
</script>

{#snippet content()}
	<div
		class="palta-resizable-content"
		data-slot="resizable-panel-content"
		id={sheet ? panelId : undefined}
		inert={!sheet && panel.collapsed && !strip}
		style:flex={contentFlex}
		style:opacity={sheet ? undefined : panel.opacity}
	>
		{@render children?.()}
	</div>
{/snippet}

{#if sheet}
	<Dialog.Root bind:open={() => sheetOpen, setSheetOpen}>
		<Dialog.Content
			side="end"
			aria-label={label ?? config.messages.panel}
			class="palta-resizable-sheet"
			{duration}
			{easing}
		>
			{@render content()}
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<div
		bind:this={ref}
		{...rest}
		{@attach attach}
		id={panelId}
		class={['palta-resizable-panel', className]}
		data-slot="resizable-panel"
		data-state={panel.state}
		data-sized={panel.sized ? '' : undefined}
		style:flex={basis}
		style:--palta-resizable-min={minimum}
		style:--palta-resizable-duration={duration === undefined ? undefined : `${duration}ms`}
		style:justify-content={panel.frozen !== null && panel.beforeHandle && !strip
			? 'flex-end'
			: undefined}
	>
		{@render content()}
	</div>
{/if}
