<!--
@component
The frame and the state of a chat transcript. Holds a `MessageScroller.Viewport` and a
`MessageScroller.Jump`, and renders the transcript's polite status region after them. Renders a
`<div>`. Through `bind:this`, `announce(text)` announces text again, equal text included, and
`scrollToEnd()` goes to the end at once.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setTranscript } from '../../motion/enter.svelte.js';
	import { MessageScrollerState, setMessageScroller } from './message-scroller.svelte.js';
	import type { MessageScrollerAlign } from './types.js';
	import './message-scroller.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Names the scroll region. */
		label: string;
		/**
		 * Text of the status region, for discrete events such as a reply starting or ending. Each new
		 * value is announced.
		 */
		status?: string;
		/** Where a transcript shorter than the viewport sits: at the top or at the bottom. */
		align?: MessageScrollerAlign;
		/**
		 * Bindable, written by the component. Whether the end is in view, which is when it follows.
		 * `true` at every mount.
		 */
		atEnd?: boolean;
		/** Called when the component changes `atEnd`. */
		onAtEndChange?: (atEnd: boolean) => void;
		/**
		 * Called when the start comes within one viewport height of view, and again after the
		 * messages change while it stays that close. For loading older messages.
		 */
		onReachStart?: () => void;
		/**
		 * Messages, tool calls, reasoning, markers and questions that arrive while the end is in view
		 * fade in, a question unfolds as it arrives, and a question folds into its record when it
		 * settles. Content already there when the transcript mounts, or when this turns on, does not
		 * animate. Under reduced motion nothing moves.
		 */
		motion?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		label,
		status = '',
		align = 'start',
		atEnd = $bindable(true),
		onAtEndChange,
		onReachStart,
		motion = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const scroller = new MessageScrollerState({
		get label() {
			return label;
		},
		get onReachStart() {
			return onReachStart;
		},
		get atEnd() {
			return atEnd;
		},
		get motion() {
			return motion;
		},
		setAtEnd(value) {
			atEnd = value;
			onAtEndChange?.(value);
		}
	});
	setMessageScroller(scroller);
	setTranscript(scroller);

	// The view opens at the end, whatever the bound variable held for an earlier instance. Read once,
	// at mount.
	// svelte-ignore state_referenced_locally
	if (!atEnd) {
		atEnd = true;
		onAtEndChange?.(true);
	}

	// The status text sits in blocks keyed on `status` and on a counter, so each new value and each
	// announcement replaces the text node and is read, the same text again included.
	let text = $derived(status);
	let count = $state(0);

	/** Announces `value` in the status region, also when it equals the text there. */
	export function announce(value: string) {
		text = value;
		count++;
	}

	/** Goes to the end at once and follows from there, and leaves focus where it is. */
	export function scrollToEnd() {
		scroller.scrollToEnd();
	}
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-message-scroller', className]}
	data-slot="message-scroller"
	data-at-end={atEnd ? '' : undefined}
	data-gliding={scroller.gliding ? '' : undefined}
	data-align={align}
>
	{@render children?.()}
	<div class="palta-message-scroller-status" data-slot="message-scroller-status" role="status">
		{#key status}{#key count}{text}{/key}{/key}
	</div>
</div>
