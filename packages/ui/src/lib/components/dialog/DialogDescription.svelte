<!--
@component
A sentence or two that says what the dialog is for, as a `<p>`. The content is described by it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getDialogRoot } from './dialog.svelte.js';
	import './dialog.css';

	interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLParagraphElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getDialogRoot('Dialog.Description or AlertDialog.Description');

	function attach() {
		root.descriptionMounted = true;
		return () => {
			root.descriptionMounted = false;
		};
	}
</script>

<p
	bind:this={ref}
	{...rest}
	{@attach attach}
	id={root.descriptionId}
	class={['palta-dialog-description', className]}
	data-slot={`${root.slot}-description`}
>
	{@render children?.()}
</p>
