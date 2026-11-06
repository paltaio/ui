<!--
@component
A picture of a person, an agent or a project: the image once it loads, else initials from `name`,
else an icon. It is an image named `name`, or hidden with `decorative`. Inside an `AvatarGroup`
the group's size and variant apply.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { ClassValue, HTMLAttributes, HTMLImgAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconUser } from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import { getAvatarDefaults } from './context.js';
	import type { AvatarShape, AvatarSize, AvatarStatus, AvatarVariant } from './types.js';
	import './avatar.css';

	interface Props
		extends
			Omit<
				HTMLAttributes<HTMLSpanElement>,
				'class' | 'children' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-hidden'
			>,
			Pick<
				HTMLImgAttributes,
				'srcset' | 'sizes' | 'crossorigin' | 'referrerpolicy' | 'loading' | 'decoding'
			> {
		/** The accessible name, and the source of the initials. */
		name: string;
		/** The image URL. Until it loads, and if it fails, the initials or the icon show. */
		src?: string;
		/** Replaces the initials taken from `name`. An empty string shows the icon. */
		initials?: string;
		/** Shown when there are no initials. Defaults to a person. */
		icon?: IconData;
		/** Defaults to `md`. Inside an `AvatarGroup` the group's size applies instead. */
		size?: AvatarSize;
		/** Defaults to `circle`. */
		shape?: AvatarShape;
		/** Defaults to `soft`. Inside an `AvatarGroup` the group's variant applies instead. */
		variant?: AvatarVariant;
		/** Hides the avatar from assistive technology, for one beside the same name in text. */
		decorative?: boolean;
		onStatusChange?: (status: AvatarStatus) => void;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let {
		name,
		src,
		srcset,
		sizes,
		crossorigin,
		referrerpolicy,
		loading,
		decoding,
		initials: initialsProp,
		icon = iconUser,
		size: sizeProp,
		shape = 'circle',
		variant: variantProp,
		decorative = false,
		onStatusChange,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const group = getAvatarDefaults();
	const size = $derived(group?.size ?? sizeProp ?? 'md');
	const variant = $derived(group?.variant ?? variantProp ?? 'soft');
	const blank = $derived(name.trim() === '');
	const hidden = $derived(decorative || blank);

	const firstLetter = (word: string) => /[\p{L}\p{N}]/u.exec(word)?.[0] ?? '';

	const initials = $derived.by(() => {
		if (blank) return '';
		let letters = initialsProp?.trim();
		if (letters === undefined) {
			const firsts = name.normalize('NFC').split(/\s+/).map(firstLetter).filter(Boolean);
			const ends = firsts.length > 1 ? [firsts[0], firsts.at(-1)] : firsts;
			letters = ends.join('').toLocaleUpperCase(config.locale);
		}
		if (size !== 'xs') return letters;
		const graphemes = new Intl.Segmenter(config.locale, { granularity: 'grapheme' });
		return graphemes.segment(letters).containing(0)?.segment ?? '';
	});

	/** The outcome of the image at `src`; any other `src` is still loading. */
	let settled: { src: string; status: 'loaded' | 'error' } | undefined = $state();
	const status: AvatarStatus = $derived(
		!src ? 'none' : settled?.src === src ? settled.status : 'loading'
	);

	$effect(() => {
		const current = status;
		untrack(() => onStatusChange?.(current));
	});

	const settle = (outcome: 'loaded' | 'error', from = src) => {
		if (from && from === src) settled = { src: from, status: outcome };
	};

	/**
	 * Reads the image's state once it is in the document: an image that loaded or failed before
	 * that, from the cache or before hydration, fired its event before the listener existed. A
	 * natural width of 0 is a failed image, or a loaded one with no natural width such as an SVG
	 * sized 0; `decode()` tells them apart.
	 */
	const early: Attachment<HTMLImageElement> = (img) =>
		untrack(() => {
			const from = src;
			if (!img.complete || !from || img.getAttribute('src') !== from) return;
			if (img.naturalWidth > 0) settle('loaded', from);
			else
				img.decode().then(
					() => settle('loaded', from),
					() => settle('error', from)
				);
		});
</script>

<span
	bind:this={ref}
	{...rest}
	class={['palta-avatar', className]}
	data-slot="avatar"
	data-status={status}
	data-size={size}
	data-shape={shape}
	data-variant={variant}
	role={hidden ? undefined : 'img'}
	aria-label={hidden ? undefined : name}
	aria-hidden={hidden ? 'true' : undefined}
>
	{#if status !== 'loaded'}
		{#if initials}
			<span class="palta-avatar-initials" aria-hidden="true">{initials}</span>
		{:else}
			<Icon {icon} />
		{/if}
	{/if}
	{#if src && status !== 'error'}
		<img
			{src}
			{srcset}
			{sizes}
			{crossorigin}
			{referrerpolicy}
			{loading}
			{decoding}
			alt=""
			onload={() => settle('loaded')}
			onerror={() => settle('error')}
			{@attach early}
		/>
	{/if}
</span>
