<!--
@component
A `<textarea>` that grows with its text from `rows` lines up to `maxRows`, then scrolls.
-->
<script lang="ts">
	import type { ClassValue, HTMLTextareaAttributes } from 'svelte/elements';
	import '../input/input.css';
	import './textarea.css';

	interface Props extends Omit<HTMLTextareaAttributes, 'value' | 'rows' | 'class' | 'children'> {
		/** Bindable. */
		value?: string | null;
		/** Lines shown when empty. Defaults to 3. */
		rows?: number;
		/** Lines it grows to before it scrolls. Without it, it keeps growing. */
		maxRows?: number;
		class?: ClassValue;
		ref?: HTMLTextAreaElement | null;
	}

	let {
		value = $bindable(),
		rows = 3,
		maxRows,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<textarea
	bind:this={ref}
	bind:value
	{...rest}
	{rows}
	class={['palta-textarea', className]}
	data-slot="textarea"
	style:--palta-textarea-rows={rows}
	style:--palta-textarea-max-rows={maxRows}></textarea>
