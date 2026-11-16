<!--
@component
The region of a `Toaster`. It renders where the `Toaster` is, or at the end of the topmost open
modal dialog, and moves itself as dialogs open and close. A region announces a toast once its
arrival ends, unless the toast is already closing, the region is inside an `inert` element, or the
queue marks the toast announced already.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { MediaQuery, SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { getConfig } from '../../config/context.js';
	import { focusNear, takeFocus } from '../../focus/after.js';
	import { topModal, watchModals } from '../../overlay/modal.js';
	import { iconClose, iconStatusSuccessFill, iconStatusWarningFill } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import type { QueueState } from './queue.svelte.js';
	import { ToastSwipe } from './swipe.svelte.js';
	import type { Toast } from './types.js';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
		store: QueueState;
		/** Milliseconds of a success's countdown. */
		duration: number;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let { store, duration, class: className, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const id = $props.id();
	/** The toasts the current status element announced. */
	const announced = new SvelteSet<number>();
	/** The `<li>` of each toast. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from events and untracked effects, never reactively
	const items = new Map<number, HTMLElement>();
	/** The toasts whose arrival ended. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from events, never reactively
	const arrived = new Set<number>();
	const icons = { success: iconStatusSuccessFill, warning: iconStatusWarningFill };
	const popover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	/** Whether the deck is folded, as the region's CSS decides it. */
	const folds = () =>
		ref != null &&
		getComputedStyle(ref).getPropertyValue('--palta-toast-folded-deck').trim() === '1';

	/**
	 * Each toast's depth in the deck: the open toasts newer than it, 0 for the front one. Under
	 * reduced motion a toast that closes without eviction stays counted until it leaves, so the next
	 * one takes the front's place once, after the fade.
	 */
	const depths = $derived.by(() => {
		const still = reducedMotion.current || ref?.closest('[data-rm]') != null;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- rebuilt on each change
		const depth = new Map<number, number>();
		let newer = 0;
		for (const toast of store.toasts.toReversed()) {
			depth.set(toast.id, newer);
			if (!toast.closing || (still && !toast.evicted)) newer++;
		}
		return depth;
	});
	/** Whether each closing toast's fold was shut when it closed; it stays so. */
	const frozen = new SvelteMap<number, boolean>();
	/** Whether each open toast's fold is shut, from its depth. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from an untracked effect
	const folded = new Map<number, boolean>();

	$effect.pre(() => {
		for (const toast of store.toasts) {
			if (!toast.closing) folded.set(toast.id, (depths.get(toast.id) ?? 0) > 0);
			else if (!untrack(() => frozen.has(toast.id))) {
				untrack(() => frozen.set(toast.id, folded.get(toast.id) ?? false));
			}
		}
	});

	const swipe = new ToastSwipe({
		swipeable: (key) =>
			store.toasts.some((toast) => toast.id === key && !toast.closing) &&
			(depths.get(key) === 0 || !folds()),
		close: (key) => store.close(key)
	});

	/** The element that had focus before focus entered the region. */
	let returnTo: HTMLElement | null = null;
	/** Where the region goes back to: its parent and the node after it at mount. */
	let home: { parent: Node; next: Node | null } | null = null;
	/** The dialog the region is in, or `undefined` while it is in its place. */
	let placed: HTMLDialogElement | undefined = $state();

	const word = (toast: Toast) =>
		toast.kind === 'warning' ? config.messages.toastWarning : config.messages.toastSuccess;

	function place(node: HTMLElement) {
		home = node.parentNode && { parent: node.parentNode, next: node.nextSibling };
		const into = topModal();
		into?.append(node);
		placed = into;
		if (popover) {
			node.popover = 'manual';
			node.showPopover();
		}
		const off = [
			watchModals(() => move(topModal())),
			on(node, 'focusin', (event) => {
				const from = event.relatedTarget;
				if (!(from instanceof Node && node.contains(from))) {
					returnTo = from instanceof HTMLElement ? from : null;
				}
			}),
			// A deck that fans out in a stack taller than the viewport can push the close button that
			// has focus out of view; once its rows have opened, it scrolls back into view.
			on(node, 'transitionend', (event) => {
				if (event.propertyName !== 'grid-template-rows') return;
				const active = document.activeElement;
				if (active instanceof HTMLElement && node.contains(active))
					active.scrollIntoView({ block: 'nearest' });
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	}

	/** A CSS transition in flight, to start again where it was after a move. */
	interface Flight {
		element: Element;
		keyframes: Keyframe[];
		timing: EffectTiming;
		time: number;
	}

	const rows = { open: 'minmax(0px, 1fr)', shut: 'minmax(0px, 0fr)' };

	/**
	 * The keyframes of a transition, to run on after a move. Chromium reports both keyframes of a
	 * `grid-template-rows` transition as the track's current height, so a fold's keyframes are its
	 * open and shut states, ending at the one the deck gives it.
	 */
	function keyframesOf(
		transition: CSSTransition,
		effect: KeyframeEffect,
		element: Element,
		deckFolded: boolean
	) {
		if (transition.transitionProperty !== 'grid-template-rows') return effect.getKeyframes();
		const row = element.closest('.palta-toast');
		const shut = row?.hasAttribute('data-folded') === true && deckFolded;
		return shut
			? [{ gridTemplateRows: rows.open }, { gridTemplateRows: rows.shut }]
			: [{ gridTemplateRows: rows.shut }, { gridTemplateRows: rows.open }];
	}

	/**
	 * Moves the region into `to`, or back to its place, right as the list of open dialogs changes,
	 * while the dialog it leaves still renders. The move restarts every CSS animation in the region
	 * and drops every transition, so each animation's time is read before it and set again after
	 * it, and each transition in flight runs on from where it was through `animate()`: arrivals,
	 * exits, countdowns and the deck go on from where they were. The new place gets a new status
	 * element, which starts empty.
	 */
	function move(to: HTMLDialogElement | undefined) {
		const node = ref;
		if (!node || !home || to === placed) return;
		announced.clear();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to this call
		const times = new Map<Element, Map<string, number>>();
		const flights: Flight[] = [];
		const deckFolded = folds();
		for (const animation of node.getAnimations({ subtree: true })) {
			const effect = animation.effect;
			if (!(effect instanceof KeyframeEffect) || typeof animation.currentTime !== 'number')
				continue;
			const element = effect.target;
			if (!element) continue;
			if (animation instanceof CSSAnimation) {
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to this call
				const named = times.get(element) ?? new Map<string, number>();
				named.set(animation.animationName, animation.currentTime);
				times.set(element, named);
			} else if (animation instanceof CSSTransition) {
				flights.push({
					element,
					keyframes: keyframesOf(animation, effect, element, deckFolded),
					timing: effect.getTiming(),
					time: animation.currentTime
				});
			}
		}
		if (to) to.append(node);
		else home.parent.insertBefore(node, home.next?.parentNode === home.parent ? home.next : null);
		placed = to;
		// The page is going away with the dialog, such as when both unmount together.
		if (!node.isConnected) return;
		// A popover taken out of the document is hidden, and runs no animation until it shows again.
		if (popover) node.showPopover();
		for (const animation of node.getAnimations({ subtree: true })) {
			const effect = animation.effect;
			if (!(animation instanceof CSSAnimation) || !(effect instanceof KeyframeEffect)) continue;
			const time = effect.target && times.get(effect.target)?.get(animation.animationName);
			if (typeof time === 'number') animation.currentTime = time;
		}
		for (const { element, keyframes, timing, time } of flights) {
			const animation = element.animate(keyframes, {
				duration: timing.duration,
				delay: timing.delay,
				easing: timing.easing
			});
			animation.currentTime = time;
		}
	}

	const item = (toast: Toast) => (node: HTMLElement) => {
		const key = toast.id;
		items.set(key, node);
		// Closed before it ever showed, such as the oldest of four raised at once.
		if (untrack(() => toast.closing)) node.dataset.unseen = '';
		return () => {
			items.delete(key);
			arrived.delete(key);
			folded.delete(key);
			frozen.delete(key);
			swipe.forget(key);
		};
	};

	/**
	 * Moves focus off a toast that is closing: to the close button of the next open toast, else of
	 * the previous one, else where focus was before it entered the region, else the element nearest
	 * the region.
	 */
	function moveFocus(key: number) {
		const list = store.toasts;
		const index = list.findIndex((toast) => toast.id === key);
		const stays = (toast: Toast) => !toast.closing && toast.id !== key && items.has(toast.id);
		const next = list.slice(index + 1).find(stays) ?? list.slice(0, index).findLast(stays);
		const button =
			next && items.get(next.id)?.querySelector<HTMLElement>('[data-slot="toast-close"]');
		if (button && takeFocus(button)) return;
		if (returnTo?.isConnected && takeFocus(returnTo)) return;
		if (ref) focusNear(ref);
	}

	// A toast closes with focus on it: its close button was pressed, or a newer toast pushed it out.
	// Focus moves before the toast turns inert: Chromium blurs an element that turns inert, and the
	// focused element is read before then. A toast that closes while a finger swipes it stays where
	// the finger left it.
	$effect.pre(() => {
		for (const toast of store.toasts) {
			if (!toast.closing) continue;
			const holds = untrack(() => items.get(toast.id)?.contains(document.activeElement));
			if (holds) untrack(() => moveFocus(toast.id));
			untrack(() => swipe.stop(toast.id));
		}
	});

	function announce(toast: Toast) {
		if (toast.closing || ref?.parentElement?.closest('[inert]') !== null) return;
		if (store.announce(toast.id)) announced.add(toast.id);
	}

	function arrive(toast: Toast, node: HTMLElement) {
		node.dataset.arrived = '';
		arrived.add(toast.id);
		announce(toast);
		// In a stack that scrolls, the toast that arrived below the visible part glides into view.
		node.scrollIntoView({ block: 'nearest' });
	}

	/** Announces the toasts that arrived and are not announced yet, from a new status element. */
	function announceArrived() {
		for (const toast of store.toasts) if (arrived.has(toast.id)) announce(toast);
	}

	function ended(toast: Toast, event: AnimationEvent) {
		const node = event.currentTarget as HTMLElement;
		const name = event.animationName;
		if (event.target === node) {
			if (name === 'palta-toast-countdown') store.close(toast.id);
			else if (name === 'palta-toast-open' || name === 'palta-toast-open-still') {
				if (!arrived.has(toast.id)) arrive(toast, node);
			}
		} else if (
			event.target instanceof Element &&
			event.target.parentElement === node &&
			(name === 'palta-toast-collapse' || name === 'palta-toast-collapse-still')
		) {
			store.remove(toast.id);
		}
	}
</script>

<section
	bind:this={ref}
	{...rest}
	{@attach place}
	class={['palta-toaster', className]}
	data-slot="toaster"
	data-swiping={swipe.dragging === null ? undefined : ''}
	aria-label={config.messages.notifications}
	style:--palta-toast-duration={`${duration}ms`}
>
	{#if store.toasts.length > 0}
		<ol class="palta-toast-list" data-slot="toast-list">
			{#each store.toasts as toast (toast.id)}
				{const titleId = `${id}-${toast.id}`}
				<li
					{@attach item(toast)}
					class="palta-toast"
					data-slot="toast"
					data-kind={toast.kind}
					data-state={toast.closing ? 'closed' : 'open'}
					data-depth={depths.get(toast.id) ?? 0}
					data-folded={(toast.closing ? frozen.get(toast.id) : (depths.get(toast.id) ?? 0) > 0)
						? ''
						: undefined}
					data-evicted={toast.evicted ? '' : undefined}
					data-front-close={toast.front ? '' : undefined}
					data-swipe={swipe.dragging === toast.id
						? 'drag'
						: swipe.out.has(toast.id)
							? 'out'
							: undefined}
					inert={toast.closing}
					style:--palta-toast-depth={depths.get(toast.id) ?? 0}
					style:--palta-toast-swipe-to={swipe.out.get(toast.id)?.to}
					style:--palta-toast-swipe-easing={swipe.out.get(toast.id)?.easing}
					onanimationend={(event) => ended(toast, event)}
				>
					<div class="palta-toast-frame" data-slot="toast-frame">
						<div class="palta-toast-fold" data-slot="toast-fold">
							<div class="palta-toast-body" data-slot="toast-body">
								<div
									{@attach swipe.attach(toast.id)}
									class="palta-toast-content"
									data-slot="toast-content"
								>
									<span class="palta-toast-icon" data-slot="toast-icon" aria-hidden="true">
										<Icon icon={icons[toast.kind]} />
									</span>
									<div class="palta-toast-text" data-slot="toast-text">
										<p id={titleId} class="palta-toast-title" data-slot="toast-title">
											<span class="palta-toast-kind" data-slot="toast-kind"
												>{`${word(toast)}: `}</span
											>{toast.title}
										</p>
										{#if toast.description}
											<p class="palta-toast-description" data-slot="toast-description">
												{toast.description}
											</p>
										{/if}
									</div>
									<Button
										class="palta-toast-close"
										data-slot="toast-close"
										variant="ghost"
										size="sm"
										icon={iconClose}
										aria-label={config.messages.dismiss}
										aria-describedby={titleId}
										onclick={() => store.close(toast.id)}
									/>
								</div>
							</div>
						</div>
					</div>
				</li>
			{/each}
		</ol>
	{/if}
	{#key placed}
		<div
			class="palta-toaster-status"
			data-slot="toaster-status"
			role="status"
			aria-atomic="false"
			onanimationend={(event) => {
				if (event.animationName === 'palta-toast-status') announceArrived();
			}}
		>
			{#each store.toasts.filter((toast) => announced.has(toast.id)) as toast (toast.id)}
				<p>
					{`${word(toast)}: ${toast.title}${toast.description ? ` ${toast.description}` : ''}`}
				</p>
			{/each}
		</div>
	{/key}
</section>
