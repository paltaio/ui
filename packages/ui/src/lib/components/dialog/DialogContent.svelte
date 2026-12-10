<!--
@component
The dialog: a native `<dialog>` shown with `showModal()`, above the page in the browser's top
layer, with the rest of the page inert while it is open. With `side` it is a sheet along that edge
of the viewport, which a swipe toward the edge closes, and with `sheetBelow` a bottom sheet on
narrow viewports. It renders where it is placed, so it keeps the theme, font, and direction of its
ancestors.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLDialogAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { setOverlayHost } from '../../overlay/host.js';
	import { openModal } from '../../overlay/modal.js';
	import { lockScroll } from '../../overlay/scroll-lock.js';
	import { firstTabbable, tabbables } from '../../focus/tabbable.js';
	import { getConfig } from '../../config/context.js';
	import { iconClose } from '../../icons/index.js';
	import { setFrame } from '../../frame/frame.svelte.js';
	import { belowMedia, type BreakpointWidth } from '../../viewport/breakpoint.svelte.js';
	import Button from '../button/Button.svelte';
	import DialogClose from './DialogClose.svelte';
	import { getDialogRoot } from './dialog.svelte.js';
	import { SheetSwipe } from './swipe.svelte.js';
	import type {
		DialogEscapeKeydownBehavior,
		DialogHeight,
		DialogInteractOutsideBehavior,
		DialogSide,
		DialogSize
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
		/** The width of a dialog that is not a sheet. */
		size?: DialogSize;
		/** Whether the dialog fits its content or has a fixed height. No effect on a side sheet. */
		height?: DialogHeight;
		/**
		 * A breakpoint token's name or a CSS length. Below this viewport width a dialog without
		 * `side` is a bottom sheet with a grab bar.
		 */
		sheetBelow?: string;
		/** Renders a close button in the top inline-end corner, after the children. */
		closeButton?: boolean;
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
		 * the enter easing to open and the standard easing to close. A sheet released after a drag
		 * goes back or closes on a spring easing instead.
		 */
		easing?: string;
		/**
		 * Called once the dialog has closed, before it returns focus to the element focused before
		 * it opened, or to the trigger. After `event.preventDefault()` it moves no focus.
		 */
		onCloseAutoFocus?: (event: Event) => void;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDialogElement | null;
	}

	let {
		side,
		swipe = true,
		handle = false,
		size = 'md',
		height = 'fit',
		sheetBelow,
		closeButton = false,
		interactOutsideBehavior = 'close',
		escapeKeydownBehavior = 'close',
		duration,
		easing,
		onCloseAutoFocus,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getDialogRoot('Dialog.Content');
	const config = getConfig();
	setOverlayHost(() => ref);
	setFrame(() => 'surface');

	// A length that is not a token name goes into the query as written, so any CSS length works.
	// Read with no wait for mount: a dialog mounted open is shown before the next update, and the
	// server renders no open dialog to match.
	const narrow = $derived(
		sheetBelow === undefined ? undefined : belowMedia(sheetBelow as BreakpointWidth)
	);
	/** The edge of the sheet: `side`, or the bottom below `sheetBelow`. */
	const edge = $derived(side ?? (narrow?.current ? 'bottom' : undefined));
	const grabBar = $derived((edge === 'top' || edge === 'bottom') && (handle || side === undefined));

	type Phase = 'open' | 'closing' | 'closed';

	let phase: Phase = $state(untrack(() => root.open) ? 'open' : 'closed');
	const present = $derived(root.open || phase !== 'closed');

	/** The element that had focus before the dialog opened. */
	let opener: HTMLElement | null = null;
	/** The element inside that had focus when the dialog started closing. */
	let held: HTMLElement | null = null;
	/** Takes the dialog out of the list of open modal dialogs. */
	let leave: (() => void) | null = null;
	/** Releases the page scroll lock the dialog holds while it is open. */
	let unlock: (() => void) | null = null;
	/**
	 * The border-box block size, in pixels, a centered dialog that fits its content had when it
	 * opened, `null` until it is read or once the dialog has closed.
	 */
	let openHeight: number | null = $state(null);
	/** Reads `openHeight` in its first callback, then stops. */
	let opening: ResizeObserver | null = null;
	/** While its bottom edge is held where it opened: centered and fitting its content. */
	const anchored = $derived(openHeight !== null && edge === undefined && height === 'fit');
	// Unmounting while open or closing takes the dialog out of the list too.
	onDestroy(() => {
		leave?.();
		unlock?.();
		opening?.disconnect();
	});

	const sheet = new SheetSwipe({
		get side() {
			return swipe ? edge : undefined;
		},
		ready: (node, event) =>
			phase === 'open' && (!onBackdrop(node, event) || interactOutsideBehavior === 'close'),
		close: () => {
			root.setOpen(false);
			return !root.open;
		}
	});

	function show(node: HTMLDialogElement) {
		if (node.open) return;
		const active = document.activeElement;
		opener = active instanceof HTMLElement && active !== document.body ? active : null;
		node.showModal();
		leave = openModal(node);
		// Untracked: `attach` shows a dialog mounted open, and a change of these must not run it again.
		if (untrack(() => edge === undefined && height === 'fit')) readOpenHeight(node);
		focusFirst(node);
		unlock ??= lockScroll();
	}

	/**
	 * The first callback comes after layout and before the first paint of the open dialog, once the
	 * parts have registered, so it reads the height the dialog is first drawn at. Transforms of the
	 * opening transition do not change `borderBoxSize`.
	 */
	function readOpenHeight(node: HTMLDialogElement) {
		opening = new ResizeObserver(([entry]) => {
			opening?.disconnect();
			opening = null;
			const size = entry?.borderBoxSize[0];
			if (size) openHeight = size.blockSize;
		});
		opening.observe(node);
	}

	/**
	 * Chrome and Safari open a dialog on its first focusable element, which can be a scroller with
	 * `tabindex="-1"`, and Firefox on its first tab stop. Here every engine opens on the dialog when
	 * it has `autofocus`, else on the first element with `autofocus` that takes focus, else on the
	 * first tab stop that is not the viewport of a ScrollArea holding tab stops, else on the dialog.
	 */
	function focusFirst(node: HTMLDialogElement) {
		if (node.hasAttribute('autofocus')) {
			if (document.activeElement !== node) node.focus();
			return;
		}
		// One in a hidden panel or a disabled field cannot take focus, and the next one is tried.
		for (const element of node.querySelectorAll<HTMLElement>('[autofocus]')) {
			element.focus();
			if (document.activeElement === element) return;
		}
		const target = firstTabbable(
			node,
			(element) =>
				!element.matches('[data-slot="scroll-area-viewport"]') || firstTabbable(element) === null
		);
		if (target) target.focus();
		else if (document.activeElement !== node) node.focus();
	}

	/**
	 * Browsers move focus back to the element focused before `showModal()`. A click does not focus
	 * a button in Safari, so there that element can be missing, and focus goes to the trigger.
	 */
	function closed(node: HTMLDialogElement) {
		phase = 'closed';
		node.inert = false;
		held = null;
		opening?.disconnect();
		opening = null;
		openHeight = null;
		leave?.();
		leave = null;
		unlock?.();
		unlock = null;
		const event = new Event('closeautofocus', { cancelable: true });
		onCloseAutoFocus?.(event);
		if (event.defaultPrevented) return;
		const active = document.activeElement;
		if (active && active !== document.body && !node.contains(active)) return;
		(opener?.isConnected ? opener : root.triggerNode)?.focus();
	}

	/** Ends the exit: the dialog leaves the top layer, and the page takes input again. */
	function exited(node: HTMLDialogElement) {
		if (phase !== 'closing') return;
		// Out of the list while it still renders, so what moves out of it keeps its animations.
		leave?.();
		leave = null;
		node.close();
		closed(node);
	}

	$effect(() => {
		const open = root.open;
		untrack(() => {
			const node = ref;
			if (!node) return;
			if (open) {
				// A swipe close the app refuses keeps the sheet's settle back.
				if (phase !== 'open') sheet.reset();
				phase = 'open';
				// Opened again while closing: it takes input again, with focus where it was.
				node.inert = false;
				if (held?.isConnected) held.focus();
				held = null;
				show(node);
				return;
			}
			if (phase === 'closed') return;
			if (!node.open) {
				closed(node);
				return;
			}
			// The dialog stays modal, in the top layer, until its exit ends. It takes no input
			// meanwhile, so a second press cannot act on it again. Firefox and Safari keep focus on an
			// element that turns inert, and Enter still clicks it.
			phase = 'closing';
			const active = document.activeElement;
			held = active instanceof HTMLElement && node.contains(active) ? active : null;
			held?.blur();
			node.inert = true;
			sheet.closing();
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

	// Runs once the dialog is in, after its title and description register as they mount.
	if (DEV) {
		$effect(() => {
			const node = ref;
			if (node) untrack(() => warn(node));
		});
	}

	function warn(node: HTMLDialogElement) {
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
		// A press that starts in the dialog and ends on the backdrop, such as a text selection, keeps
		// it open.
		let pressedBackdrop = false;
		const off = [
			// Escape, in the topmost modal dialog only. Closing waits for the exit.
			on(node, 'cancel', (event) => {
				event.preventDefault();
				if (escapeKeydownBehavior === 'close') root.setOpen(false);
			}),
			// Closed by the browser: an Escape it does not let a page prevent, which follows prevented
			// ones with no other input between, or `<form method="dialog">`.
			on(node, 'close', () => {
				if (node.open) return;
				if (phase !== 'closed') closed(node);
				root.setOpen(false);
			}),
			// The exit ends with the empty animation the closed dialog runs for as long as its exit.
			on(node, 'animationend', (event) => {
				if (event.target === node && event.animationName === 'palta-dialog-exit') exited(node);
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
		// Untracked: `show` calls `openModal`, whose watchers can read and write state; tracking them
		// would tear down and re-run this attachment while the dialog is opening.
		untrack(() => {
			if (root.open) show(node);
		});
		return () => {
			for (const stop of off) stop();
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
		data-side={edge}
		data-size={size}
		data-height={height}
		data-anchored={anchored ? '' : undefined}
		data-parts={root.partKinds}
		data-close-button={closeButton ? '' : undefined}
		data-dragging={root.open && sheet.dragging ? '' : undefined}
		style:--palta-dialog-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-dialog-easing={easing}
		style:--palta-dialog-release={root.open ? sheet.settleEasing : sheet.exitEasing}
		style:translate={root.open ? sheet.translate : null}
		style:--palta-dialog-fade={root.open ? sheet.fade : null}
		style:--palta-dialog-open-height={openHeight === null ? null : `${openHeight}px`}
	>
		{#if grabBar}
			<div class="palta-dialog-handle" data-slot={`${root.slot}-handle`} aria-hidden="true"></div>
		{/if}
		{@render children?.()}
		<!-- Last, so focus starts on the first field and the button is the last tab stop. -->
		{#if closeButton}
			<DialogClose>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconClose}
						aria-label={config.messages.close}
						class="palta-dialog-close-button"
						data-slot="dialog-close-button"
					/>
				{/snippet}
			</DialogClose>
		{/if}
	</dialog>
{/if}
