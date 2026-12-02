import {
	autoUpdate,
	computePosition,
	detectOverflow,
	flip,
	getOverflowAncestors,
	limitShift,
	offset,
	platform,
	shift,
	size,
	type ClientRectObject,
	type Middleware,
	type Placement,
	type VirtualElement
} from '@floating-ui/dom';
import { onMount, untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { on } from 'svelte/events';
import type { Direction } from '../config/context.js';
import { layoutReference } from './layout-reference.js';

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Align = 'start' | 'center' | 'end';

/** A point in the viewport, in pixels. */
export interface Point {
	x: number;
	y: number;
}

/** Space kept between the content and the edges of the viewport, in pixels. */
const collisionPadding = 8;

const sides: readonly Side[] = ['top', 'right', 'bottom', 'left'];

/** The side and the alignment of a floating-ui placement. */
function split(placement: Placement): [Side, Align] {
	const side = sides.find((entry) => placement.startsWith(entry)) ?? 'bottom';
	const align = placement.endsWith('-start')
		? 'start'
		: placement.endsWith('-end')
			? 'end'
			: 'center';
	return [side, align];
}

/**
 * Moves the node to the end of `to`, an element or a selector for one. Without `to` it goes to
 * the element `fallback` returns, or `document.body` when that is `null` too.
 */
export function portal(
	to: HTMLElement | string | undefined,
	fallback: () => Element | null | undefined
): Attachment<HTMLElement> {
	return (node) => {
		const target =
			to === undefined ? fallback() : typeof to === 'string' ? document.querySelector(to) : to;
		(target ?? document.body).append(node);
		// An unmounting ancestor removes only the nodes still inside its own range.
		return () => node.remove();
	};
}

/**
 * The transform origin: on the side toward the trigger, and along it at the edge the content is
 * aligned by, so that edge holds still while the content scales. It is an edge of the content
 * itself, so it also holds still after `shift` has moved the content off the trigger's edge.
 */
function origin(side: Side, align: Align, rtl: boolean) {
	const along = align === 'center' ? '50%' : align === 'start' ? '0' : '100%';
	if (side === 'top' || side === 'bottom') {
		const x = align === 'center' || !rtl ? along : along === '0' ? '100%' : '0';
		return `${x} ${side === 'bottom' ? '0' : '100%'}`;
	}
	return `${side === 'right' ? '0' : '100%'} ${along}`;
}

/**
 * The `fitContent` middleware (`PlaceOptions.fitContent`), before `flip`. Over the trigger it places
 * the node by its full height on either side, so its top is where the full content ends up and a
 * node that is still growing stays in place while its height catches up. `gap` is the distance
 * from the trigger.
 */
function fitContent(node: HTMLElement, gap: number): Middleware {
	return {
		name: 'fitContent',
		async fn(state) {
			const [side, align] = split(state.placement);
			if (side !== 'top' && side !== 'bottom') return {};
			const { reference, floating } = state.rects;
			// The scroll measure is in whole pixels: it stands for the height only where it is at least
			// 1px more than the box's own.
			const scroll = node.scrollHeight + node.offsetHeight - node.clientHeight;
			const height = scroll >= floating.height + 1 ? scroll : floating.height;
			// The first and last y inside the viewport, less the padding.
			const box = await detectOverflow(state, { padding: collisionPadding });
			const top = state.y + box.top;
			const bottom = state.y + floating.height - box.bottom;
			const room = {
				bottom: bottom - (reference.y + reference.height + gap),
				top: reference.y - gap - top
			};
			const other = side === 'top' ? 'bottom' : 'top';
			if (height <= room[side]) return {};
			if (height <= room[other] || room[other] > room[side]) {
				return { reset: { placement: align === 'center' ? other : `${other}-${align}` } };
			}
			const y =
				side === 'bottom'
					? Math.max(top, bottom - height)
					: Math.min(bottom, top + height) - height;
			// How far over the trigger it moved, from the full height on both sides, so it stays the
			// same while the node's own height changes.
			const over =
				side === 'bottom'
					? Math.abs(y - state.y)
					: Math.abs(y + height - (state.y + floating.height));
			return { y, data: { over } };
		}
	};
}

/** Where the node's bottom edge is, in the coordinates of its containing block. */
const bottomEdge: Middleware = {
	name: 'bottomEdge',
	fn: ({ y, rects }) => ({ data: { end: y + rects.floating.height } })
};

/** Whether two boxes are within half a pixel of each other on every edge. */
function sameBox(a: ClientRectObject, b: ClientRectObject) {
	return (
		Math.abs(a.x - b.x) < 0.5 &&
		Math.abs(a.y - b.y) < 0.5 &&
		Math.abs(a.width - b.width) < 0.5 &&
		Math.abs(a.height - b.height) < 0.5
	);
}

/** The offset a running glide moves the node by now, in pixels: its computed `translate`. */
function gliding(node: HTMLElement) {
	const translate = getComputedStyle(node).translate;
	return translate === 'none' ? [] : translate.split(' ').map((value) => parseFloat(value));
}

/** The trigger of each placed node, `null` for a point, and the update that places the node. */
const placed: { trigger: HTMLElement | null; update(): void }[] = [];

/** A floating-ui reference with no size, at a point. */
function pointReference({ x, y }: Point): VirtualElement {
	return {
		getBoundingClientRect: () => ({
			x,
			y,
			width: 0,
			height: 0,
			left: x,
			top: y,
			right: x,
			bottom: y
		})
	};
}

export interface PlaceOptions {
	/** Preferred side of the trigger. Flips to the opposite side when there is no room. */
	side: Side;
	/** Alignment along the side. `start` and `end` follow `dir`. */
	align: Align;
	/** Distance from the trigger in pixels. */
	sideOffset: number;
	/** Offset along the side in pixels, applied as floating-ui's `alignmentAxis`. */
	alignOffset?: number;
	dir: Direction;
	/** Sets `--palta-floating-trigger-width`. Defaults to `true`; a point has no width to set. */
	triggerWidth?: boolean;
	/**
	 * When neither the preferred side nor the opposite one has room, moves the node back inside the
	 * viewport over the trigger. Defaults to `false`, which leaves it past the edge.
	 */
	overlap?: boolean;
	/**
	 * On the top and bottom sides, places the node by its full height, its scroll height plus its
	 * borders where that is 1px or more over its box's height, which the `max-block-size` of its
	 * last side does not shorten: it moves to the opposite side when it does not fit on its own and
	 * fits there, or fits on neither and the other side has more room; fitting on neither, with at
	 * least as much room on its own side, it moves over the trigger as far as its height needs, up
	 * to the viewport's far edge. It is placed again whenever one of its children changes size.
	 * Defaults to `false`, where content capped to the room on its side stays there and scrolls.
	 */
	fitContent?: boolean;
	/**
	 * With `fitContent`, an update after the first, with the trigger's box where it was at the last
	 * update, keeps the node on the side and alignment it was placed at, with its edge at the
	 * trigger: it neither moves to the other side nor over the trigger, and `flip` does not run.
	 * Content taller than the room on that side is capped to it by
	 * `--palta-floating-available-height` and scrolls. An update after the trigger moved, or after
	 * one that put the node over the trigger, places it as without `keepSide`. A node above its
	 * trigger is placed by `bottom` instead of `top`. Defaults to `false`.
	 */
	keepSide?: boolean;
	/**
	 * When an update after the first puts the node on another side, or `fitContent` moves it over
	 * the trigger by another amount while the node has no `data-floating-follow`, it glides there
	 * from where it was over `--palta-duration-panel` (`palta-list-glide-a` and `-b` in
	 * `list.css`). A node with `data-floating-grow` does not glide: its own transition of `top` and
	 * `left` moves it. Defaults to `false`, where it moves in one frame.
	 */
	glide?: boolean;
	/** Called with the side and alignment the content ends up at after each update. */
	onplace(side: Side, align: Align): void;
}

/**
 * Keeps a `position: fixed` node next to its trigger, or at a point in the viewport, and inside the
 * viewport until the returned function is called. Each update sets the node's transform origin and
 * the `--palta-floating-available-width`, `--palta-floating-available-height`, and, unless
 * `triggerWidth` is `false` or the node is placed at a point, `--palta-floating-trigger-width`
 * variables on it, in pixels.
 *
 * A scroll of a container moves the node in an animation frame, at most once a frame, which runs
 * in the same rendering update as the scroll event, so the node stays with its trigger in every
 * painted frame. Positioning inside the scroll event stops scroll anchoring on that container for
 * good in WebKit.
 *
 * Each time the node is placed, nodes whose trigger is inside it, such as an open submenu, are
 * placed again right after, in the same frame. No container of their trigger scrolls, since the
 * node they follow is fixed, so nothing else would move them.
 */
export function place(
	node: HTMLElement,
	anchor: HTMLElement | Point,
	options: PlaceOptions
): () => void {
	const { side, align, sideOffset, alignOffset = 0, dir, onplace } = options;
	// The trigger's box before transforms, so a pressed trigger's scale does not move the content.
	const [trigger, reference] =
		anchor instanceof HTMLElement
			? [anchor, layoutReference(anchor)]
			: [null, pointReference(anchor)];
	const triggerWidth = trigger !== null && options.triggerWidth !== false;
	const placement: Placement = align === 'center' ? side : `${side}-${align}`;
	const rtl = dir === 'rtl';
	const keepSide = options.fitContent === true && options.keepSide === true;
	const inView = [
		// Kept beside the trigger; a point has no length the content could stay beside. The limit
		// holds the cross axis only where shift moves it, with `overlap`: elsewhere the only move on
		// that axis is `fitContent`'s over the trigger, which the limit would hold at the trigger's
		// edge until the node had grown past it.
		shift({
			padding: collisionPadding,
			crossAxis: options.overlap === true,
			limiter: trigger ? limitShift({ crossAxis: options.overlap === true }) : undefined
		}),
		size({
			padding: collisionPadding,
			apply({ availableWidth, availableHeight, rects }) {
				node.style.setProperty('--palta-floating-available-width', `${availableWidth}px`);
				node.style.setProperty('--palta-floating-available-height', `${availableHeight}px`);
				if (triggerWidth) {
					node.style.setProperty('--palta-floating-trigger-width', `${rects.reference.width}px`);
				}
			}
		})
	];
	const offsets = offset({ mainAxis: sideOffset, alignmentAxis: alignOffset });
	const middleware = [
		offsets,
		...(options.fitContent ? [fitContent(node, sideOffset)] : []),
		flip({ padding: collisionPadding }),
		...inView,
		...(keepSide ? [bottomEdge] : [])
	];
	/** With `keepSide`, on the side it is on, with no move to the other side or over the trigger. */
	const heldMiddleware = [offsets, ...inView, bottomEdge];
	// While the node grows (`data-floating-grow`), floating-ui measures it at its final size, its one
	// element child plus its own borders, so every stage places the grown node and placing it again
	// during the growth writes the same `left` and `top`.
	const placing = {
		...platform,
		isRTL: () => rtl,
		async getDimensions(element: Element) {
			const child = node.firstElementChild;
			if (
				element !== node ||
				!('floatingGrow' in node.dataset) ||
				node.childElementCount !== 1 ||
				!child
			) {
				return platform.getDimensions(element);
			}
			const { width, height } = await platform.getDimensions(child);
			const style = getComputedStyle(node);
			return {
				width: width + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth),
				height: height + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
			};
		}
	};
	let active = true;
	/**
	 * Where the last update put the node, how far `fitContent` moved it over the trigger, and the
	 * trigger's box at that update, with `keepSide`.
	 */
	let last: {
		placement: Placement;
		over: number;
		x: number;
		y: number;
		box: ClientRectObject | null;
	} | null = null;
	const update = () => {
		// With `keepSide`, the placement it keeps while the trigger holds still.
		const box = keepSide ? reference.getBoundingClientRect() : null;
		const held =
			box && last?.box && last.over < 1 && sameBox(box, last.box) ? last.placement : null;
		computePosition(reference, node, {
			placement: held ?? placement,
			strategy: 'fixed',
			middleware: held ? heldMiddleware : middleware,
			platform: placing
		}).then((result) => {
			if (!active) return;
			const [placedSide, placedAlign] = split(result.placement);
			const over: number = result.middlewareData.fitContent?.over ?? 0;
			const overMoves =
				Math.abs(last ? last.over - over : 0) >= 1 && !('floatingFollow' in node.dataset);
			// A growing node moves by its own transition of `top` and `left`, beside its size's.
			const growing = 'floatingGrow' in node.dataset;
			const sideMoves = last !== null && split(last.placement)[0] !== placedSide;
			if (options.glide && last && !growing && (sideMoves || overMoves)) {
				// From where it shows now, a glide still running included, to the new place; each move
				// alternates the name, which restarts it.
				const [dx = 0, dy = 0] = gliding(node);
				node.style.setProperty(
					'--palta-floating-glide',
					`${last.x + dx - result.x}px ${last.y + dy - result.y}px`
				);
				node.dataset.glide = node.dataset.glide === 'a' ? 'b' : 'a';
			}
			last = { placement: result.placement, over, x: result.x, y: result.y, box };
			node.style.left = `${result.x}px`;
			// With `keepSide`, a node above its trigger is placed by its bottom edge, so content that
			// grows before the next update grows upward and the edge at the trigger holds. `100%` of
			// `bottom` is the height of the containing block `top` counts from.
			const end: number | undefined = result.middlewareData.bottomEdge?.end;
			if (keepSide && placedSide === 'top' && end !== undefined) {
				node.style.top = 'auto';
				node.style.bottom = `calc(100% - ${end}px)`;
			} else {
				node.style.top = `${result.y}px`;
				node.style.bottom = '';
			}
			node.style.transformOrigin = origin(placedSide, placedAlign, rtl);
			onplace(placedSide, placedAlign);
			for (const other of placed) {
				if (other !== entry && other.trigger && node.contains(other.trigger)) other.update();
			}
		});
	};
	const entry = { trigger, update };
	placed.push(entry);
	const stop = autoUpdate(reference, node, update, { ancestorScroll: false });
	// Content placed by its full height is placed again when a child changes size: the node's own
	// box, capped to the room it had, may not change with it.
	let unwatch = () => {};
	if (options.fitContent) {
		const children = new ResizeObserver(update);
		const watch = () => {
			children.disconnect();
			for (const child of node.children) children.observe(child);
		};
		const childList = new MutationObserver(watch);
		watch();
		childList.observe(node, { childList: true });
		unwatch = () => {
			children.disconnect();
			childList.disconnect();
		};
	}
	let frame = 0;
	const scrolled = () => {
		frame ||= requestAnimationFrame(() => {
			frame = 0;
			update();
		});
	};
	// Every overflow ancestor of the trigger and of the node, each once. The lists end with `window`
	// and `visualViewport`, since a scroll of the page moves the trigger under fixed content. A
	// point holds still in the viewport, so only the node's own ancestors move it.
	const ancestors = [
		...(trigger ? getOverflowAncestors(trigger) : []),
		...getOverflowAncestors(node)
	];
	const scrollers = ancestors
		.filter((ancestor, index) => ancestors.indexOf(ancestor) === index)
		.map((ancestor) => on(ancestor, 'scroll', scrolled, { passive: true }));
	return () => {
		active = false;
		placed.splice(placed.indexOf(entry), 1);
		stop();
		unwatch();
		cancelAnimationFrame(frame);
		for (const off of scrollers) off();
	};
}

/**
 * Whether content that animates out should be in the DOM: from the first open after mount, and
 * after closing until its exit ends. The phase is still `open` when `open` turns false, so the
 * content is in the DOM when its closed state starts the exit. Call during component
 * initialization and attach `attach` to the content. `onexit` runs with the content when the exit
 * starts.
 *
 * The closed content runs `exit`, an empty CSS animation as long as its exit, and the
 * `animationend` of that animation on the content's own element ends the exit, also at 0 ms.
 */
export function presence(
	open: () => boolean,
	exit: string,
	onexit?: (node: HTMLElement) => void
): { readonly present: boolean; readonly attach: Attachment<HTMLElement> } {
	let mounted = $state(false);
	let phase: 'open' | 'closing' | 'closed' = $state('closed');
	let content: HTMLElement | null = null;

	onMount(() => {
		mounted = true;
	});

	$effect(() => {
		const isOpen = open();
		untrack(() => {
			if (isOpen || phase !== 'open' || !content) {
				phase = isOpen ? 'open' : 'closed';
				return;
			}
			onexit?.(content);
			phase = 'closing';
		});
	});

	const attach: Attachment<HTMLElement> = (node) => {
		content = node;
		const off = on(node, 'animationend', (event) => {
			if (event.target === node && event.animationName === exit && phase === 'closing') {
				phase = 'closed';
			}
		});
		return () => {
			off();
			if (content === node) content = null;
		};
	};

	return {
		get present() {
			return mounted && (open() || phase !== 'closed');
		},
		attach
	};
}

/**
 * Stops the click that ends the current press, so a press on the backdrop of a dialog closes the
 * floating content but not the dialog. The next press ends the wait for it.
 */
export function swallowClick() {
	const stop = () => {
		offClick();
		offPress();
	};
	const offClick = on(
		window,
		'click',
		(event) => {
			event.preventDefault();
			event.stopPropagation();
			stop();
		},
		{ capture: true }
	);
	const offPress = on(window, 'pointerdown', stop, { capture: true });
}
