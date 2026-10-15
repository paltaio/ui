<!--
A 400px transcript of `count` messages, each at least `height` pixels tall, between two fields.
Messages carry `data-message` with their number, the oldest 1. With `older`, the start region holds
a "Load older messages" button that prepends ten messages of 100px. With `controls`, each message
holds a button. `behavior` goes to the jump control. With `wrapped`, the messages sit in a column
wrapper and each `data-message` unit inside an `article`. `transcript` keys Root, so a new value
mounts a new instance.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import * as MessageScroller from './index.js';

	interface Message {
		id: number;
		text: string;
		height: number;
		/** Blocks added to the message, in pixels. */
		extra: number[];
	}

	let {
		count = 40,
		height = 50,
		label = 'Transcript',
		status = '',
		align,
		fade = false,
		dir = 'ltr',
		theme,
		jumpLabel,
		older = false,
		controls = false,
		childJump = false,
		behavior,
		wrapped = false,
		revealScrollbar,
		transcript = 'a',
		endButton = false,
		atEnd = $bindable(true),
		onAtEndChange,
		onReachStart
	}: {
		count?: number;
		height?: number;
		label?: string;
		status?: string;
		align?: 'start' | 'end';
		fade?: boolean;
		dir?: 'ltr' | 'rtl';
		theme?: string;
		jumpLabel?: string;
		older?: boolean;
		controls?: boolean;
		/** Renders the jump control through its `child` snippet. */
		childJump?: boolean;
		behavior?: 'instant' | 'smooth';
		/** Puts the messages in a column wrapper, and each unit inside an `article`. */
		wrapped?: boolean;
		revealScrollbar?: boolean;
		/** The transcript shown: a new value mounts a new Root. */
		transcript?: string;
		/** Gives the first message a "Copy" button at the content's inline end. */
		endButton?: boolean;
		atEnd?: boolean;
		onAtEndChange?: (atEnd: boolean) => void;
		onReachStart?: () => void;
	} = $props();

	let first = 1;
	let next = 1;
	const make = (id: number, px: number): Message => ({
		id,
		text: `Message ${id}`,
		height: px,
		extra: []
	});

	// The first render takes the initial count; later changes go through the functions below.
	// svelte-ignore state_referenced_locally
	const messages: Message[] = $state(Array.from({ length: count }, () => make(next++, height)));

	/** Adds `n` messages of `px` pixels at the end. */
	export function append(n = 1, px = height) {
		messages.push(...Array.from({ length: n }, () => make(next++, px)));
	}

	/** Adds `n` messages of `px` pixels before the oldest. */
	export function prepend(n = 1, px = height) {
		const added = Array.from({ length: n }, (_, i) => make(first - n + i, px));
		first -= n;
		messages.unshift(...added);
	}

	/** Adds a block of `px` pixels at the end of message `id`. */
	export function grow(id: number, px: number) {
		messages.find((message) => message.id === id)?.extra.push(px);
	}

	/** Removes the last block added to message `id`. */
	export function shrink(id: number) {
		messages.find((message) => message.id === id)?.extra.pop();
	}

	/** Adds `text` to the last message, as one streamed chunk. */
	export function chunk(text = ' token') {
		const last = messages.at(-1);
		if (last) last.text += text;
	}

	/** Removes every message. */
	export function clear() {
		messages.length = 0;
	}

	let root: ReturnType<typeof MessageScroller.Root> | undefined = $state();

	/** Announces `text` through Root, the same text again included. */
	export function announce(text: string) {
		root?.announce(text);
	}

	/** Puts the view at the end through Root. */
	export function scrollToEnd() {
		root?.scrollToEnd();
	}
</script>

{#snippet unit(message: Message)}
	<div data-message={message.id}>
		<p style:min-block-size="{message.height}px">{message.text}</p>
		{#if endButton && message.id === 1}
			<p style:text-align="end"><Button size="sm">Copy</Button></p>
		{/if}
		{#if controls}
			<Button size="sm">Details {message.id}</Button>
		{/if}
		{#each message.extra as px, index (index)}
			<div style:block-size="{px}px"></div>
		{/each}
	</div>
{/snippet}

<input aria-label="Start" />

<div {dir} data-theme={theme} style:inline-size="360px">
	{#key transcript}
		<MessageScroller.Root
			bind:this={root}
			{label}
			{status}
			{align}
			bind:atEnd
			{onAtEndChange}
			{onReachStart}
			data-testid="root"
			style="block-size: 400px"
		>
			<MessageScroller.Viewport {fade} {revealScrollbar}>
				{#snippet start()}
					{#if older}
						<Button size="sm" onclick={() => prepend(10, 100)}>Load older messages</Button>
					{:else}
						<p>Start of the session</p>
					{/if}
				{/snippet}
				{#if wrapped}
					<div data-testid="column" style:margin-inline="auto" style:max-inline-size="320px">
						{#each messages as message (message.id)}
							<article>{@render unit(message)}</article>
						{/each}
					</div>
				{:else}
					{#each messages as message (message.id)}
						{@render unit(message)}
					{/each}
				{/if}
			</MessageScroller.Viewport>
			{#if childJump}
				<MessageScroller.Jump label={jumpLabel} {behavior}>
					{#snippet child({ props })}
						<button {...props} data-testid="own-jump">{jumpLabel ?? 'Back to the end'}</button>
					{/snippet}
				</MessageScroller.Jump>
			{:else}
				<MessageScroller.Jump label={jumpLabel} {behavior} />
			{/if}
		</MessageScroller.Root>
	{/key}
	<p data-testid="at-end">{atEnd ? 'at the end' : 'away'}</p>
</div>

<input aria-label="End" />
