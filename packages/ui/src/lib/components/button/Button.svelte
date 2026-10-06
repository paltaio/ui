<!--
@component
Renders a `<button type="button">`, or an `<a>` when `href` is set.
A button with no text content, such as a single `Icon`, needs an `aria-label`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type {
		ClassValue,
		HTMLAnchorAttributes,
		HTMLButtonAttributes,
		MouseEventHandler
	} from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconSpinner } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import '../spinner/spinner.css';
	import './button.css';

	interface BaseProps {
		variant?: 'primary' | 'soft' | 'ghost' | 'danger';
		size?: 'sm' | 'md';
		disabled?: boolean;
		/**
		 * Shows a spinner, sets `aria-busy`, adds `loadingLabel` to the description, and ignores
		 * activation while keeping focus. A loading link drops its `href`.
		 */
		loading?: boolean;
		/** Description while loading. Defaults to the `loading` message. */
		loadingLabel?: string;
		class?: ClassValue;
		children?: Snippet;
	}

	interface ButtonElementProps extends BaseProps, Omit<HTMLButtonAttributes, keyof BaseProps> {
		href?: undefined;
		ref?: HTMLButtonElement | null;
	}

	interface LinkElementProps
		extends BaseProps, Omit<HTMLAnchorAttributes, keyof BaseProps | 'href' | 'type'> {
		href: string;
		ref?: HTMLAnchorElement | null;
	}

	type PropKeys = keyof ButtonElementProps | keyof LinkElementProps;

	/**
	 * Both branches map over the same keys, so `keyof` of the union is one key set. With two
	 * different key sets that each hold a `data-${string}` index signature, TypeScript expands
	 * their intersection past its union size limit (TS2590). Keys of the other branch take
	 * only `undefined`.
	 */
	type Branch<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	type ButtonProps = Branch<ButtonElementProps>;
	type LinkProps = Branch<LinkElementProps> & { href: string };

	let {
		variant = 'primary',
		size = 'md',
		disabled = false,
		loading = false,
		loadingLabel,
		class: className,
		children,
		ref = $bindable(null),
		type = 'button',
		'aria-describedby': describedBy,
		...rest
	}: ButtonProps | LinkProps = $props();

	const config = getConfig();
	const loadingId = $props.id();
	const description = $derived(
		[loading ? loadingId : undefined, describedBy].filter(Boolean).join(' ') || undefined
	);
	const inactiveLink = $derived(disabled || loading);

	function guard<E extends HTMLButtonElement | HTMLAnchorElement>(
		handler: MouseEventHandler<E> | null | undefined
	): MouseEventHandler<E> {
		return (event) => {
			if (loading || disabled) {
				event.preventDefault();
				return;
			}
			handler?.(event);
		};
	}
</script>

{#snippet content()}
	{#if loading}
		<Icon icon={iconSpinner} class="palta-spinner-icon" />
		<span id={loadingId} data-slot="button-loading" hidden>
			{loadingLabel ?? config.messages.loading}
		</span>
	{/if}
	{@render children?.()}
{/snippet}

{#if rest.href === undefined}
	<button
		bind:this={ref}
		class={['palta-button', className]}
		data-slot="button"
		data-variant={variant}
		data-size={size}
		data-disabled={disabled ? '' : undefined}
		data-loading={loading ? '' : undefined}
		{type}
		{disabled}
		aria-busy={loading ? 'true' : undefined}
		{...rest}
		aria-describedby={description}
		onclick={guard(rest.onclick)}
	>
		{@render content()}
	</button>
{:else}
	<a
		bind:this={ref}
		class={['palta-button', className]}
		data-slot="button"
		data-variant={variant}
		data-size={size}
		data-disabled={disabled ? '' : undefined}
		data-loading={loading ? '' : undefined}
		role={inactiveLink ? 'link' : undefined}
		aria-disabled={inactiveLink ? 'true' : undefined}
		tabindex={disabled ? -1 : loading ? 0 : undefined}
		aria-busy={loading ? 'true' : undefined}
		{...rest}
		href={inactiveLink ? undefined : rest.href}
		aria-describedby={description}
		onclick={guard(rest.onclick)}
	>
		{@render content()}
	</a>
{/if}
