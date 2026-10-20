<!--
@component
The box with the editable text, which grows with its content from `rows` to `maxRows` lines, then
scrolls. The server renders the value read-only in the same box, which the editor replaces once
it mounts. The editable is a multiline textbox named by `label` or `aria-labelledby`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import LabelText from '../label/LabelText.svelte';
	import { getComposer, type InputOptions } from './composer.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** The accessible name of the editable. Without it, pass `aria-labelledby`. */
		label?: string;
		/** Shown while the value is empty. */
		placeholder?: string;
		/** Lines shown when empty. Defaults to 1. */
		rows?: number;
		/** Lines it grows to before it scrolls. Defaults to 8. */
		maxRows?: number;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		label,
		placeholder,
		rows = 1,
		maxRows = 8,
		'aria-labelledby': labelledBy,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const composer = getComposer('Composer.Input');

	if (DEV) {
		$effect(() => {
			if (!label && !labelledBy) {
				console.warn('Composer.Input: the editable needs label or aria-labelledby');
			}
		});
	}

	const input: InputOptions = {
		get label() {
			return label;
		},
		get labelledBy() {
			return labelledBy ?? undefined;
		},
		get placeholder() {
			return placeholder;
		}
	};

	// The editor reads the name and the placeholder when it updates.
	$effect(() => {
		void label;
		void labelledBy;
		void placeholder;
		untrack(() => composer.refresh());
	});

	const set = (node: HTMLElement, name: string, value: string | undefined) => {
		if (value === undefined) node.removeAttribute(name);
		else node.setAttribute(name, value);
	};

	// The open picker and its highlighted option, on the editable the editor renders.
	$effect(() => {
		const editable = composer.view?.dom;
		if (!editable) return;
		const open = composer.pickerNode !== null;
		set(editable, 'aria-controls', open ? composer.pickerId : undefined);
		set(editable, 'aria-activedescendant', open ? composer.highlighted?.id : undefined);
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-composer-input', className]}
	data-slot="composer-input"
	style:--palta-composer-rows={rows}
	style:--palta-composer-max-rows={maxRows}
	{@attach (box) => untrack(() => composer.attachInput(box, input))}
>
	{#if !composer.view}
		<div class="palta-composer-editable" data-slot="composer-editable" dir={composer.dir}>
			<p data-placeholder={placeholder}><LabelText value={composer.current} /></p>
		</div>
	{/if}
</div>
