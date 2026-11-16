<!--
@component
Paging buttons under a list the app pages itself. In `replace` mode, Next page, then First page
while `onFirst` is set; in `append` mode, Show more. A button with no page to go to stays in
place, disabled, and keeps focus. Renders a `<div role="group">`, which needs an `aria-label` or
`aria-labelledby`; it holds a visually hidden `<span role="status">` with `status`, then the
buttons.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import Button from '../button/Button.svelte';
	import type { PagerMode } from './types.js';
	import './pager.css';

	type PagerButton = 'next' | 'first' | 'more';

	interface BaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** A next page exists. */
		hasNext: boolean;
		/** Called when Next page, or Show more in `append` mode, is pressed. */
		onNext: () => void;
		/**
		 * A page is loading. The button pressed last shows `Button`'s loading state; before any
		 * press, Next page or Show more does.
		 */
		loading?: boolean;
		/** Read politely when it changes, and again each time `loading` turns false. */
		status?: string;
		class?: ClassValue;
		/** The group. */
		ref?: HTMLDivElement | null;
	}

	interface ReplaceProps extends BaseProps {
		/** Defaults to `replace`. */
		mode?: Extract<PagerMode, 'replace'>;
		/** The list is past its first page. */
		hasFirst?: boolean;
		/** Called when First page is pressed. First page renders only with it. */
		onFirst?: () => void;
	}

	interface AppendProps extends BaseProps {
		mode: Extract<PagerMode, 'append'>;
		hasFirst?: never;
		onFirst?: never;
	}

	type PropKeys = keyof ReplaceProps | keyof AppendProps;

	/**
	 * Both modes map over one key set. A union of the two interfaces, each with a
	 * `data-${string}` index signature, is past TypeScript's union size limit (TS2590) in the
	 * generated declarations.
	 */
	type Branch<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	interface RequiredProps {
		hasNext: boolean;
		onNext: () => void;
	}

	type Props =
		| (Branch<ReplaceProps> & RequiredProps)
		| (Branch<AppendProps> & RequiredProps & { mode: Extract<PagerMode, 'append'> });

	let {
		mode = 'replace',
		hasNext,
		onNext,
		hasFirst = false,
		onFirst,
		loading = false,
		status,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();

	/** The button pressed last, which shows the loading state. */
	let last: PagerButton | null = $state(null);
	const busy = $derived.by(() => {
		if (!loading) return null;
		return last ?? (mode === 'append' ? 'more' : 'next');
	});

	function press(button: PagerButton, handler: (() => void) | undefined) {
		last = button;
		handler?.();
	}

	if (DEV) {
		$effect(() => {
			if (!rest['aria-label'] && !rest['aria-labelledby'])
				console.warn('Pager: the group needs aria-label or aria-labelledby');
		});
	}
</script>

<div
	bind:this={ref}
	{...rest}
	role="group"
	class={['palta-pager', className]}
	data-slot="pager"
	data-mode={mode}
>
	<span role="status" class="palta-pager-status" data-slot="pager-status">
		{#key loading}{loading ? '' : status}{/key}
	</span>
	{#if mode === 'append'}
		<Button
			size="sm"
			focusableWhenDisabled
			disabled={!hasNext}
			data-slot="pager-more"
			loading={busy === 'more'}
			onclick={() => press('more', onNext)}
		>
			{config.messages.pagerMore}
		</Button>
	{:else}
		<Button
			size="sm"
			focusableWhenDisabled
			disabled={!hasNext}
			data-slot="pager-next"
			loading={busy === 'next'}
			onclick={() => press('next', onNext)}
		>
			{config.messages.pagerNext}
		</Button>
		{#if onFirst}
			<Button
				size="sm"
				focusableWhenDisabled
				disabled={!hasFirst}
				data-slot="pager-first"
				loading={busy === 'first'}
				onclick={() => press('first', onFirst)}
			>
				{config.messages.pagerFirst}
			</Button>
		{/if}
	{/if}
</div>
