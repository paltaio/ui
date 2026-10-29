<!--
@component
The dialog's name, as an `<h2>`. The content is labelled by it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getDialogRoot } from './dialog.svelte.js';
	import './dialog.css';

	interface Props extends Omit<HTMLAttributes<HTMLHeadingElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLHeadingElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getDialogRoot('Dialog.Title or AlertDialog.Title');

	function attach() {
		root.titleMounted = true;
		return () => {
			root.titleMounted = false;
		};
	}
</script>

<h2
	bind:this={ref}
	{...rest}
	{@attach attach}
	id={root.titleId}
	class={['palta-dialog-title', className]}
	data-slot={`${root.slot}-title`}
>
	{@render children?.()}
</h2>
