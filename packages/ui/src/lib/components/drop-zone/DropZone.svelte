<!--
@component
Wraps content, such as a message composer, that takes files dropped onto it or pasted while focus
is inside it. While files are dragged over it, an overlay covers it. Text and link drags, and
pastes without files, are left to the browser.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { splitFiles } from '../../files/accept.js';
	import { iconUpload } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import './drop-zone.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'ondragenter' | 'ondragleave' | 'ondragover' | 'ondrop' | 'onpaste'
	> {
		/** Called with the dropped or pasted files that `accept` lets through. */
		onFiles: (files: File[]) => void;
		/** Called with the dropped or pasted files that `accept` turns away. */
		onReject?: (files: File[]) => void;
		/** File types to take, as in `<input accept>`: extensions, MIME types, `image/*`. */
		accept?: string;
		/** Defaults to true. With false, only the first accepted file goes to `onFiles`. */
		multiple?: boolean;
		/** Ignores drops and pastes, and shows no overlay. */
		disabled?: boolean;
		/** Takes files pasted while focus is inside. Defaults to true. */
		paste?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		onFiles,
		onReject,
		accept,
		multiple = true,
		disabled = false,
		paste = true,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();

	/*
	 * A drag enters and leaves every element inside the zone, and enters the next element before it
	 * leaves the last one, so the count of entries not yet left stays above zero until the drag
	 * leaves the zone.
	 */
	let depth = $state(0);
	const dragging = $derived(depth > 0 && !disabled);

	const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

	function deliver(files: File[]) {
		const { accepted, rejected } = splitFiles(files, accept, multiple);
		if (accepted.length > 0) onFiles(accepted);
		if (rejected.length > 0) onReject?.(rejected);
	}

	/** Clipboard images can come without a name. */
	function named(file: File) {
		if (file.name || !file.type.startsWith('image/')) return file;
		const extension = file.type.slice('image/'.length).split(/[+;]/)[0];
		return new File([file], `${config.messages.pastedImage}.${extension}`, {
			type: file.type,
			lastModified: file.lastModified
		});
	}

	function ondragenter(event: DragEvent) {
		if (carriesFiles(event)) depth += 1;
	}

	function ondragleave() {
		if (depth > 0) depth -= 1;
	}

	function ondragover(event: DragEvent) {
		if (!event.dataTransfer || !carriesFiles(event) || event.defaultPrevented) return;
		// Cancelling dragover allows a drop, so the browser does not open the file. A disabled zone
		// allows the drop effect none, which ends the drag without a drop.
		event.preventDefault();
		event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
	}

	function ondrop(event: DragEvent) {
		depth = 0;
		if (!carriesFiles(event) || event.defaultPrevented) return;
		event.preventDefault();
		if (!disabled) deliver(Array.from(event.dataTransfer?.files ?? []));
	}

	function onpaste(event: ClipboardEvent) {
		if (!paste || disabled || event.defaultPrevented) return;
		const files = Array.from(event.clipboardData?.files ?? []);
		if (files.length === 0) return;
		event.preventDefault();
		deliver(files.map(named));
	}
</script>

<!-- dragend goes to the drag's source, which can be outside the zone. It clears the overlay when
Escape cancels a drag that started in the page. -->
<svelte:window ondragend={() => (depth = 0)} />

<div
	bind:this={ref}
	{...rest}
	class={['palta-drop-zone', className]}
	data-slot="drop-zone"
	data-dragging={dragging ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
	{ondragenter}
	{ondragleave}
	{ondragover}
	{ondrop}
	{onpaste}
>
	{@render children?.()}
	{#if dragging}
		<div class="palta-drop-zone-overlay" data-slot="drop-zone-overlay">
			<Icon icon={iconUpload} />
			{config.messages.dropFiles}
		</div>
	{/if}
</div>
