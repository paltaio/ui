<!--
@component
The dialog: a native `<dialog>` shown with `showModal()`, above the page in the browser's top
layer, with the rest of the page inert while it is open. With `side` it is a sheet along that edge
of the viewport, which a swipe toward the edge closes. It renders where it is placed, so it keeps
the theme, font, and direction of its ancestors.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { tick, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLDialogAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { setOverlayHost } from '../../overlay/host.js';
	import { lockScroll } from '../../overlay/scroll-lock.js';
	import { tabbables } from '../../focus/tabbable.js';
	import { getDialogRoot } from './dialog.svelte.js';
	import { SheetSwipe } from './swipe.svelte.js';
	import type {
		DialogEscapeKeydownBehavior,
		DialogInteractOutsideBehavior,
		DialogSide
	} from './types.js';
	import './dialog.css';

	interface Props extends Omit<
		HTMLDialogAttributes,
		'class' | 'id' | 'open' | 'role' | 'closedby' | 'aria-labelledby' | 'aria-describedby'
	> {
		/** Makes the dialog a sheet that slides in from this edge and spans it. */
		side?: DialogSide;
		/** Whether a sheet closes when it is swiped toward its edge. Without `side` it does nothing. */
		swipe?: boolean;
		/** Shows a grab bar on the inner edge of a `top` or `bottom` sheet. */
		handle?: boolean;
		/** What a press on the backdrop does. */
		interactOutsideBehavior?: DialogInteractOutsideBehavior;
		/** What Escape does. */
		escapeKeydownBehavior?: DialogEscapeKeydownBehavior;
		/**
		 * Milliseconds the dialog and its backdrop animate, opening and closing. Defaults to the dialog
		 * duration, or the panel duration for a sheet, to open, and a shorter one to close. Reduced
		 * motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the animations, opening and closing, such as `linear`. Defaults to
		 * the enter easing to open and the standard easing to close.
		 */
		easing?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDialogElement | null;
	}

	let {
		side,
		swipe = true,
		handle = false,
		interactOutsideBehavior = 'close',
		escapeKeydownBehavior = 'close',
		duration,
		easing,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getDialogRoot('Dialog.Content');
	setOverlayHost(() => ref);

	type Phase = 'open' | 'closing' | 'closed';

	let phase: Phase = $state(untrack(() => root.open) ? 'open' : 'closed');
	const present = $derived(root.open || phase !== 'closed');

	/** The element that had focus before the dialog opened. */
	let opener: HTMLElement | null = null;
	/** The element inside that had focus when the dialog started closing. */
	let held: HTMLElement | null = null;
	let generation = 0;

	const sheet = new SheetSwipe({
		get side() {
			return swipe ? side : undefined;
		},
		ready: (node, event) => phase === 'open' && own(node).length === 0 && !onBackdrop(node, event),
		close: () => {
			root.setOpen(false);
			return !root.open;
		}
	});

	type OwnAnimation = Animation & { effect: KeyframeEffect };

	/**
	 * The animations of the dialog and its backdrop. Not those of elements inside it: one there,
	 * such as a spinner, may never end.
	 */
	function own(node: HTMLDialogElement) {
		return node
			.getAnimations({ subtree: true })
			.filter(
				(animation): animation is OwnAnimation =>
					animation.effect instanceof KeyframeEffect && animation.effect.target === node
			);
	}

	/** How far each running animation got, as a fraction, by pseudo-element: `null` is the dialog. */
	let reached = new Map<string | null, number>();

	// Before the state on the element changes, while the animations of the old state still run.
	$effect.pre(() => {
		const open = root.open;
		untrack(() => {
			reached = new Map(
				ref && open !== (phase === 'open')
					? own(ref).map(({ currentTime, effect }) => {
							const duration = Number(effect.getComputedTiming().duration);
							return [effect.pseudoElement, duration > 0 ? Number(currentTime) / duration : 1];
						})
					: []
			);
		});
	});

	/**
	 * Starts the animations of the new state as far along as those of the old one got, so a dialog
	 * closed while it opens, or opened while it closes, turns around where it is. Opening and
	 * closing take different times, so this goes by fraction.
	 */
	function resume(node: HTMLDialogElement) {
		if (reached.size === 0) return;
		for (const animation of own(node)) {
			const fraction = reached.get(animation.effect.pseudoElement);
			if (fraction === undefined) continue;
			const duration = Number(animation.effect.getComputedTiming().duration);
			animation.currentTime = (1 - fraction) * duration;
		}
		reached = new Map();
	}

	function show(node: HTMLDialogElement) {
		if (node.open) return;
		const active = document.activeElement;
		opener = active instanceof HTMLElement && active !== document.body ? active : null;
		node.showModal();
	}

	/**
	 * Browsers move focus back to the element focused before `showModal()`. A click does not focus
	 * a button in Safari, so there that element can be missing, and focus goes to the trigger.
	 */
	function closed(node: HTMLDialogElement) {
		phase = 'closed';
		node.inert = false;
		held = null;
		const active = document.activeElement;
		if (active && active !== document.body && !node.contains(active)) return;
		(opener?.isConnected ? opener : root.triggerNode)?.focus();
	}

	$effect(() => {
		const open = root.open;
		untrack(() => {
			const node = ref;
			if (!node) return;
			if (open) {
				generation++;
				phase = 'open';
				sheet.reset();
				// Opened again while closing: it takes input again, with focus where it was.
				node.inert = false;
				if (held?.isConnected) held.focus();
				held = null;
				show(node);
				resume(node);
				return;
			}
			if (phase === 'closed') return;
			if (!node.open) {
				closed(node);
				return;
			}
			// The dialog stays modal, in the top layer, until its exit animation and the backdrop's end.
			// It takes no input meanwhile, so a second press cannot act on it again. Firefox and Safari
			// keep focus on an element that turns inert, and Enter still clicks it.
			phase = 'closing';
			const active = document.activeElement;
			held = active instanceof HTMLElement && node.contains(active) ? active : null;
			held?.blur();
			node.inert = true;
			const current = ++generation;
			resume(node);
			sheet.closing(own(node));
			Promise.allSettled(own(node).map((animation) => animation.finished)).then(() => {
				if (current !== generation) return;
				node.close();
				closed(node);
			});
		});
	});

	/** Whether a pointer event is on the backdrop: on the dialog element, outside its box. */
	function onBackdrop(node: HTMLDialogElement, event: MouseEvent) {
		if (event.target !== node) return false;
		const box = node.getBoundingClientRect();
		return (
			event.clientX < box.left ||
			event.clientX > box.right ||
			event.clientY < box.top ||
			event.clientY > box.bottom
		);
	}

	function warn(node: HTMLDialogElement) {
		if (!node.isConnected) return;
		const [name, article] = root.alert ? ['AlertDialog', 'an'] : ['Dialog', 'a'];
		if (!root.titleMounted && !node.hasAttribute('aria-label')) {
			console.warn(
				`${name}.Content: add ${article} ${name}.Title, or an aria-label, to name the dialog`
			);
		}
		if (root.alert && !root.descriptionMounted) {
			console.warn('AlertDialog.Content: add an AlertDialog.Description that says what happens');
		}
	}

	function attach(node: HTMLDialogElement) {
		root.contentMounted = true;
		const unlock = lockScroll();
		// A press that starts in the dialog and ends on the backdrop, such as a text selection, keeps
		// it open.
		let pressedBackdrop = false;
		const off = [
			// Escape, in the topmost modal dialog only. Closing waits for the exit animation.
			on(node, 'cancel', (event) => {
				event.preventDefault();
				if (escapeKeydownBehavior === 'close') root.setOpen(false);
			}),
			// Closed by the browser: an Escape it does not let a page prevent, which follows prevented
			// ones with no other input between, or `<form method="dialog">`.
			on(node, 'close', () => {
				if (node.open) return;
				generation++;
				if (phase !== 'closed') closed(node);
				root.setOpen(false);
			}),
			// Tab from the last element goes to the first, and Shift+Tab from the first to the last.
			// Left to the browser, focus goes out to the browser's own UI, or stays on the edge
			// element. The element compared is the one focused now: a popover inside may have moved
			// focus to its trigger for the browser to go on from there.
			on(node, 'keydown', (event) => {
				if (event.key !== 'Tab' || event.defaultPrevented) return;
				const active = document.activeElement;
				if (!active || active.closest('dialog') !== node) return;
				const list = tabbables(node);
				const first = list[0];
				const last = list.at(-1);
				if (!first || !last) {
					event.preventDefault();
					return;
				}
				const edge = event.shiftKey ? active === node || active === first : active === last;
				if (!edge) return;
				event.preventDefault();
				(event.shiftKey ? last : first).focus();
			}),
			on(node, 'pointerdown', (event) => {
				pressedBackdrop = onBackdrop(node, event);
			}),
			on(node, 'click', (event) => {
				const dismiss = pressedBackdrop && onBackdrop(node, event);
				pressedBackdrop = false;
				if (dismiss && !root.alert && interactOutsideBehavior === 'close') root.setOpen(false);
			})
		];
		if (root.open) show(node);
		if (DEV) tick().then(() => warn(node));
		return () => {
			for (const stop of off) stop();
			unlock();
			root.contentMounted = false;
		};
	}
</script>

{#if present}
	<dialog
		bind:this={ref}
		{...rest}
		{@attach attach}
		{@attach sheet.attach}
		id={root.contentId}
		role={root.alert ? 'alertdialog' : undefined}
		aria-labelledby={root.titleMounted ? root.titleId : undefined}
		aria-describedby={root.descriptionMounted ? root.descriptionId : undefined}
		class={['palta-dialog-content', className]}
		data-slot={`${root.slot}-content`}
		data-state={root.open ? 'open' : 'closed'}
		data-side={side}
		data-swiped={sheet.released ? '' : undefined}
		style:--palta-dialog-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-dialog-easing={easing}
		style:translate={sheet.translate}
		style:--palta-dialog-fade={sheet.fade}
	>
		{#if handle && (side === 'top' || side === 'bottom')}
			<div class="palta-dialog-handle" data-slot={`${root.slot}-handle`} aria-hidden="true"></div>
		{/if}
		{@render children?.()}
	</dialog>
{/if}
