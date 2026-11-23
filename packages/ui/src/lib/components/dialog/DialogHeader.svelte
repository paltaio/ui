<!--
@component
The top of the dialog, as a `<div>`: the title, the description, and controls below them such as a
`Tabs.List`. It stays in view while `Dialog.Body` scrolls.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getDialogRoot } from './dialog.svelte.js';
	import './dialog.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getDialogRoot('Dialog.Header');
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach root.attachPart('header')}
	class={['palta-dialog-header', className]}
	data-slot="dialog-header"
>
	{@render children?.()}
</div>
