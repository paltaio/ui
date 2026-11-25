<!--
@component
Renders a `<button type="button">`, or an `<a>` when `href` is set.
With `icon` and no children the button is square and needs an `aria-label`. A snippet `icon`, such
as an `Avatar`, sets its own size.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type {
		ClassValue,
		HTMLAnchorAttributes,
		HTMLButtonAttributes,
		MouseEventHandler
	} from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconSpinner } from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import '../spinner/spinner.css';
	import { getButtonDefaults, type ButtonSize, type ButtonVariant } from './context.js';
	import './button.css';

	interface BaseProps {
		/** Defaults to `soft`. Inside a `ButtonGroup` the group's variant applies instead. */
		variant?: ButtonVariant;
		/** Defaults to `md`. Inside a `ButtonGroup` the group's size applies instead. */
		size?: ButtonSize;
		/**
		 * Shown before the children: icon data, or a snippet that sizes its own content, such as an
		 * `Avatar`. The spinner replaces it while loading.
		 */
		icon?: IconData | Snippet;
		disabled?: boolean;
		/**
		 * While `disabled`, keeps the button in the tab order with `aria-disabled` in place of the
		 * native `disabled`, so it keeps focus. Its clicks still bubble, with `defaultPrevented`
		 * set; `onclick` is not called.
		 */
		focusableWhenDisabled?: boolean;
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
		variant: variantProp,
		size: sizeProp,
		icon,
		disabled = false,
		focusableWhenDisabled = false,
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
	const group = getButtonDefaults();
	const variant = $derived(group?.variant ?? variantProp ?? 'soft');
	const size = $derived(group?.size ?? sizeProp ?? 'md');
	const loadingId = $props.id();
	const description = $derived(
		[loading ? loadingId : undefined, describedBy].filter(Boolean).join(' ') || undefined
	);
	const inactiveLink = $derived(disabled || loading);
	const ariaDisabled = $derived(disabled && focusableWhenDisabled);
	const nativeDisabled = $derived(disabled && !focusableWhenDisabled);
	const iconOnly = $derived(icon !== undefined && children === undefined);

	if (DEV) {
		$effect(() => {
			if (iconOnly && !rest['aria-label'] && !rest['aria-labelledby'])
				console.warn('Button: an icon-only button needs aria-label or aria-labelledby');
		});
	}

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
	<span class="palta-button-hit" data-slot="button-hit" aria-hidden="true"></span>
	{#if loading}
		<Icon icon={iconSpinner} class={['palta-spinner-icon', !icon && 'palta-button-spinner']} />
		<span id={loadingId} data-slot="button-loading" hidden>
			{loadingLabel ?? config.messages.loading}
		</span>
	{:else if typeof icon === 'function'}
		{@render icon()}
	{:else if icon}
		<Icon {icon} />
	{/if}
	{#if children}
		<span class="palta-button-label">{@render children()}</span>
	{/if}
{/snippet}

{#if rest.href === undefined}
	<button
		bind:this={ref}
		class={['palta-button', className]}
		data-slot="button"
		data-variant={variant}
		data-size={size}
		data-icon-only={iconOnly ? '' : undefined}
		data-disabled={disabled ? '' : undefined}
		data-loading={loading ? '' : undefined}
		{type}
		disabled={nativeDisabled}
		aria-disabled={ariaDisabled ? 'true' : undefined}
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
		data-icon-only={iconOnly ? '' : undefined}
		data-disabled={disabled ? '' : undefined}
		data-loading={loading ? '' : undefined}
		role={inactiveLink ? 'link' : undefined}
		aria-disabled={inactiveLink ? 'true' : undefined}
		tabindex={nativeDisabled ? -1 : inactiveLink ? 0 : undefined}
		aria-busy={loading ? 'true' : undefined}
		{...rest}
		href={inactiveLink ? undefined : rest.href}
		aria-describedby={description}
		onclick={guard(rest.onclick)}
	>
		{@render content()}
	</a>
{/if}
