<!--
@component
A chip for one file: a thumbnail for images or an icon picked from the type, the name, and the
size, upload progress, or error. A long name truncates and shows in full on hover.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconClose, iconRefresh, iconStatusDanger } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import { formatBytes } from '../../format/bytes.js';
	import { fileIcon } from './format.js';
	import type { AttachmentStatus } from './types.js';
	import './attachment.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		name: string;
		/** In bytes. */
		size?: number;
		/** MIME type. With the extension of `name`, it picks the icon. */
		type?: string;
		/**
		 * The thumbnail: an image URL, or a Blob, such as a picked `File`, shown through an object URL
		 * the chip revokes when the Blob changes or the chip unmounts. A Blob gets an object URL only
		 * when its type is empty or `image/*`; any other Blob shows the type icon.
		 */
		src?: string | Blob;
		/** Makes the name a link that opens or downloads the file. */
		href?: string;
		/** Defaults to `ready`. */
		status?: AttachmentStatus;
		/** Upload progress from 0 to 1. Unset while uploading, the bar is indeterminate. */
		progress?: number;
		/** Shown in the error status. Defaults to the `uploadFailed` message. */
		error?: string;
		/** Shows a remove button. */
		onRemove?: () => void;
		/** Shows a retry button in the error status. */
		onRetry?: () => void;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		name,
		size,
		type,
		src,
		href,
		status = 'ready',
		progress,
		error,
		onRemove,
		onRetry,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();

	let objectUrl = $state<string>();
	// The object URL of a Blob has to be revoked when the Blob is replaced or the chip unmounts,
	// which a $derived cannot do. A picked file of unknown extension has an empty type and may still
	// be an image; if it is not, the image fails to load and the icon shows.
	$effect(() => {
		if (!(src instanceof Blob) || !(src.type === '' || src.type.startsWith('image/'))) return;
		const url = URL.createObjectURL(src);
		objectUrl = url;
		return () => {
			URL.revokeObjectURL(url);
			objectUrl = undefined;
		};
	});

	const url = $derived(typeof src === 'string' ? src : objectUrl);
	/** The last URL that failed to load as an image; the chip shows the icon for it instead. */
	let failedUrl = $state<string>();
	const thumbnail = $derived(url !== undefined && url !== failedUrl ? url : undefined);

	const percent = $derived(
		progress === undefined ? undefined : Math.round(Math.min(Math.max(progress, 0), 1) * 100)
	);
	const errorText = $derived(error ?? config.messages.uploadFailed);
	// A replacer function keeps `$` patterns in the file name literal.
	const fill = (message: string) => message.replace('{name}', () => name);
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-attachment', className]}
	data-slot="attachment"
	data-status={status}
>
	{#if status === 'uploading'}
		<span
			class="palta-attachment-progress"
			data-slot="attachment-progress"
			role="progressbar"
			aria-label={fill(config.messages.uploading)}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={percent}
			data-indeterminate={percent === undefined ? '' : undefined}
		>
			<span class="palta-attachment-bar" style:--palta-attachment-progress={(percent ?? 0) / 100}
			></span>
		</span>
	{/if}
	<span class="palta-attachment-media" data-slot="attachment-media">
		{#if thumbnail}
			<img
				src={thumbnail}
				alt=""
				data-slot="attachment-thumbnail"
				onerror={() => (failedUrl = thumbnail)}
			/>
		{:else}
			<Icon icon={fileIcon(type, name)} />
		{/if}
	</span>
	<svelte:element
		this={href === undefined ? 'span' : 'a'}
		{href}
		class="palta-attachment-name"
		data-slot="attachment-name"
		title={name}
	>
		{name}
	</svelte:element>
	{#if status === 'error'}
		<span class="palta-attachment-error" data-slot="attachment-error" title={errorText}>
			<Icon icon={iconStatusDanger} />
			<span class="palta-attachment-error-text">{errorText}</span>
		</span>
	{:else if size !== undefined}
		<span class="palta-attachment-size" data-slot="attachment-size">
			{formatBytes(size, config.locale)}
		</span>
	{/if}
	{#if status === 'error' && onRetry}
		<button
			type="button"
			class="palta-attachment-action"
			data-slot="attachment-retry"
			aria-label={fill(config.messages.retryUpload)}
			onclick={() => onRetry?.()}
		>
			<Icon icon={iconRefresh} />
		</button>
	{/if}
	{#if onRemove}
		<button
			type="button"
			class="palta-attachment-action"
			data-slot="attachment-remove"
			aria-label={fill(config.messages.removeFile)}
			onclick={() => onRemove?.()}
		>
			<Icon icon={iconClose} />
		</button>
	{/if}
</div>
