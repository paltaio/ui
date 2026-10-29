<!--
@component
One inline label, such as a file, a mention or a command, that sits on the line of the text
around it. With `href` it is a link. With `actions` it ends in a button that opens a menu of them.
Inside a composer it is an image named by its description, text and upload state, and its button
takes no tab stop.
-->
<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconMore, iconStatusDanger } from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getLabelHost } from './host.js';
	import { isSafeHref } from './value.js';
	import './label.css';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
		text: string;
		/** Shown before the text. */
		icon?: IconData;
		/** The spoken name of the kind, such as "File" or "Person", read before the text in a composer. */
		description?: string;
		/** Makes the label a link, for an `http:`, `https:` or `mailto:` URL. */
		href?: string;
		/** Defaults to `ready`. */
		status?: 'ready' | 'uploading' | 'error';
		/** Upload progress from 0 to 1. Unset while uploading, the bar is indeterminate. */
		progress?: number;
		/** `DropdownMenu.Item`s for the label's menu. */
		actions?: Snippet;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let {
		text,
		icon,
		description,
		href,
		status = 'ready',
		progress,
		actions,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const host = getLabelHost();

	let menu: ReturnType<typeof DropdownMenu.Root> | undefined = $state();
	let open = $state(false);

	// A replacer function keeps `$` patterns in the text literal.
	const fill = (message: string, key: string, value: string) =>
		message.replace(`{${key}}`, () => value);

	const name = $derived.by(() => {
		const base = description ? `${description} ${text}` : text;
		if (status === 'uploading') return fill(config.messages.labelUploading, 'label', base);
		if (status === 'error') return fill(config.messages.labelFailed, 'label', base);
		return base;
	});
	const link = $derived(!host && isSafeHref(href) ? href : undefined);
	const percent = $derived(
		progress === undefined ? undefined : Math.round(Math.min(Math.max(progress, 0), 1) * 100)
	);
	const shownIcon = $derived(status === 'error' ? (icon ?? iconStatusDanger) : icon);

	if (host) {
		onDestroy(
			host.connect({
				name: () => name,
				hasActions: () => actions !== undefined,
				isOpen: () => open,
				show: () => menu?.show('first')
			})
		);
	}
</script>

<!-- No whitespace between the parts: the label's text content is its text, followed by the failure
message when an upload outside an editor failed. -->
{#snippet content()}
	{#if shownIcon}<Icon icon={shownIcon} />{/if}<span class="palta-label-name" title={text}
		>{text}</span
	>
{/snippet}

<span
	bind:this={ref}
	data-kind={host?.kind}
	{...rest}
	class={['palta-label', className]}
	data-slot="label"
	data-status={status}
	data-selected={host?.selected ? '' : undefined}
	>{#if host}<span class="palta-label-body" role="img" aria-label={name}>{@render content()}</span
		>{:else}<svelte:element this={link ? 'a' : 'span'} href={link} class="palta-label-body"
			>{@render content()}</svelte:element
		>{/if}{#if status === 'uploading'}<span
			class="palta-label-progress"
			role={host ? undefined : 'progressbar'}
			aria-hidden={host ? 'true' : undefined}
			aria-label={host ? undefined : fill(config.messages.uploading, 'name', text)}
			aria-valuemin={host ? undefined : 0}
			aria-valuemax={host ? undefined : 100}
			aria-valuenow={host ? undefined : percent}
			data-indeterminate={percent === undefined ? '' : undefined}
			><span class="palta-label-bar" style:--palta-label-progress={(percent ?? 0) / 100}
			></span></span
		>{:else if status === 'error' && !host}<span class="palta-label-error"
			>{config.messages.uploadFailed}</span
		>{/if}{#if actions}<DropdownMenu.Root
			bind:this={menu}
			bind:open
			onOpenChange={(value) => {
				if (value) host?.select();
			}}
			finalFocus={host?.restore}
			><DropdownMenu.Trigger
				class="palta-label-more"
				aria-label={fill(config.messages.labelActions, 'label', text)}
				tabindex={host ? -1 : undefined}><Icon icon={iconMore} /></DropdownMenu.Trigger
			><DropdownMenu.Content>{@render actions()}</DropdownMenu.Content></DropdownMenu.Root
		>{/if}</span
>
