<!--
@component
Shows the toasts of a queue, by default the one `toast()` adds to. Place one as the last child of
the root layout, after the routed content. Its region renders there while no `Dialog.Content` or
`AlertDialog.Content` is open, and at the end of the topmost open one while any is, so the toasts
show above the dialog and take input. The region renders in the browser only, from
the `Toaster`'s mount on. A second `Toaster` on the same queue renders nothing.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { onMount, untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { defaultQueue, queueState, type ToastQueue } from './queue.svelte.js';
	import ToasterRegion from './ToasterRegion.svelte';
	import './toast.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLElement>,
		'class' | 'children' | 'popover' | 'aria-label'
	> {
		/**
		 * The queue to show, read once when the `Toaster` is created. Defaults to the queue `toast()`
		 * adds to.
		 */
		queue?: ToastQueue;
		/** Milliseconds a success shows before it leaves, at least 1. A warning stays. */
		duration?: number;
		class?: ClassValue;
		/** Bindable. The region element, the same one wherever it renders. */
		ref?: HTMLElement | null;
	}

	/** Milliseconds a success shows when `duration` is not given or not a finite number. */
	const defaultDuration = 4000;

	let {
		queue = defaultQueue,
		duration = defaultDuration,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const store = queueState(untrack(() => queue));
	/** Set at mount when this `Toaster` shows the queue. */
	let shows = $state(false);

	onMount(() => {
		const release = store.claim();
		if (!release) {
			if (DEV) {
				console.warn(
					'Toaster: another Toaster already shows this queue, so this one renders nothing'
				);
			}
			return;
		}
		shows = true;
		return release;
	});

	const time = $derived(Number.isFinite(duration) ? Math.max(duration, 1) : defaultDuration);

	if (DEV) {
		$effect(() => {
			if (!Number.isFinite(duration)) {
				const got = typeof duration === 'string' ? `"${duration}"` : String(duration);
				console.warn(
					`Toaster: duration must be a finite number, got ${got}; using ${defaultDuration}`
				);
			}
		});
	}
</script>

{#if shows}
	<ToasterRegion {...rest} {store} duration={time} class={className} bind:ref />
{/if}
