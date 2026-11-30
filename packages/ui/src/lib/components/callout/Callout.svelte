<!--
@component
A message in the flow of the page about the state of what the reader is looking at, with up to
two actions and an optional dismiss button. Inside a surface Card, a Dialog, a Popover, a
HoverCard, a card Table, a ToolCall, a Question, another Callout or a bubble it draws no edge; its
fill stays. Screen readers read every tone but neutral as a word before the title, or before the
body when there is no title. The title is a `<p>` unless `heading` asks for a heading. The
callout stays until the app removes it, in `onDismiss` or when the state behind it changes.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { focusNear, takeFocus } from '../../focus/after.js';
	import { findFrame, inBox, setFrame } from '../../frame/frame.svelte.js';
	import { iconClose } from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import { calloutIcons } from './icons.js';
	import type { CalloutTone, CalloutVariant } from './types.js';
	import './callout.css';

	interface BaseProps extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'title' | 'role'
	> {
		/** Sets the icon and its color, the word read before the text, and the colors of the box. */
		tone?: CalloutTone;
		/**
		 * `soft` fills the box with the tone's tint, fainter toward the bottom, and draws the text and
		 * buttons in the tone. `surface` is a card with an edge and standard buttons, the tone in the
		 * icon; in the danger tone the card and its edge take some of the danger color.
		 */
		variant?: CalloutVariant;
		/** The body. */
		children?: Snippet;
		/** Replaces the tone's icon; `null` shows none. */
		icon?: IconData | null;
		/** Up to two buttons with `size="sm"`. */
		actions?: Snippet;
		/** Renders the dismiss button. Runs after the focus move `focusAfterDismiss` describes. */
		onDismiss?: () => void;
		/**
		 * Where focus goes on a dismiss pressed while focus is in the callout: a function that
		 * returns the element, called at the press, or `false` to leave focus where it is for
		 * `onDismiss` to move. By default focus goes to the next element after the callout that Tab
		 * stops on and that takes focus, else the nearest one before it, else the closest ancestor
		 * with a `tabindex`. When focus is outside the callout at the press, it stays there.
		 */
		focusAfterDismiss?: (() => HTMLElement | null | undefined) | false;
		/** Puts `role="alert"` on the root, for an error that blocks the task in hand. */
		alert?: boolean;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	interface TitledProps extends BaseProps {
		title: string;
		/** Renders the title as a heading of this level. */
		heading?: 2 | 3 | 4 | 5 | 6;
	}

	interface UntitledProps extends BaseProps {
		title?: undefined;
		heading?: undefined;
	}

	type PropKeys = keyof TitledProps | keyof UntitledProps;

	/**
	 * Both branches map over one key set. A union of the two interfaces, each with a
	 * `data-${string}` index signature, is past TypeScript's union size limit (TS2590).
	 */
	type Branch<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	let {
		tone = 'neutral',
		variant = 'soft',
		title,
		heading,
		children,
		icon,
		actions,
		onDismiss,
		focusAfterDismiss,
		alert = false,
		class: className,
		ref = $bindable(null),
		...rest
	}: (Branch<TitledProps> & { title: string }) | Branch<UntitledProps> = $props();

	const config = getConfig();
	const frame = findFrame();
	setFrame(() => 'box');
	const titleId = $props.id();
	const glyph = $derived(icon === undefined ? calloutIcons[tone] : icon);
	const word = $derived(
		{
			neutral: undefined,
			info: config.messages.calloutInfo,
			success: config.messages.calloutSuccess,
			warning: config.messages.calloutWarning,
			danger: config.messages.calloutDanger
		}[tone]
	);

	function dismiss() {
		if (focusAfterDismiss !== false && ref?.contains(ref.ownerDocument.activeElement)) {
			const target = focusAfterDismiss?.();
			const moved = (target && takeFocus(target)) || focusNear(ref) !== null;
			if (DEV && !moved)
				console.warn(
					focusAfterDismiss
						? 'Callout: focusAfterDismiss returned no element that takes focus, and nothing around the callout does'
						: 'Callout: nothing around the callout takes focus after a dismiss; name the element with focusAfterDismiss'
				);
		}
		onDismiss?.();
	}
</script>

{#snippet toneWord()}
	{#if word}
		<span class="palta-callout-tone" data-slot="callout-tone">{`${word}: `}</span>
	{/if}
{/snippet}

<div
	bind:this={ref}
	{...rest}
	class={['palta-callout', className]}
	data-slot="callout"
	data-tone={tone}
	data-variant={variant}
	data-framed={inBox(frame()) ? '' : undefined}
	data-dismissible={onDismiss ? '' : undefined}
	data-actions={actions ? '' : undefined}
	role={alert ? 'alert' : undefined}
>
	<div class="palta-callout-content" data-slot="callout-content">
		{#if glyph}
			<span class="palta-callout-icon" data-slot="callout-icon" aria-hidden="true">
				<Icon icon={glyph} />
			</span>
		{/if}
		<div class="palta-callout-main" data-slot="callout-main">
			<div class="palta-callout-text" data-slot="callout-text">
				{#if title}
					<svelte:element
						this={heading ? `h${heading}` : 'p'}
						id={titleId}
						class="palta-callout-title"
						data-slot="callout-title"
					>
						{@render toneWord()}{title}
					</svelte:element>
				{/if}
				{#if children}
					<div class="palta-callout-body" data-slot="callout-body">
						{#if !title}
							{@render toneWord()}
						{/if}
						{@render children()}
					</div>
				{/if}
			</div>
			{#if actions}
				<div class="palta-callout-actions" data-slot="callout-actions">
					{@render actions()}
				</div>
			{/if}
		</div>
		{#if onDismiss}
			<Button
				class="palta-callout-dismiss"
				data-slot="callout-dismiss"
				variant="ghost"
				size="sm"
				icon={iconClose}
				aria-label={config.messages.dismiss}
				aria-describedby={title ? titleId : undefined}
				onclick={dismiss}
			/>
		{/if}
	</div>
</div>
