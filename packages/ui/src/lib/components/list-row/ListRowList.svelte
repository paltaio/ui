<!--
@component
A `<ul>` of `ListRow`s that is one Tab stop: the row focused last, else the selected row, else the
first row is in the tab order, and Up, Down, Home and End move between rows. A row's actions are
in the tab order only while focus is in that row. Through `bind:this`, `focusNext()` and
`focusPrevious()` move from the tab stop row, for shortcuts such as J and K.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { listRowRoving, setListRowList } from './list-row.svelte.js';
	import './list-row.css';

	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, 'class' | 'role'> {
		/** The list's name. `aria-labelledby` replaces it. */
		label?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLUListElement | null;
	}

	let { label, class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const roving = listRowRoving();
	setListRowList(roving);

	/** Focuses the row after the tab stop row. Nothing at the end. */
	export function focusNext() {
		roving.focusNext();
	}

	/** Focuses the row before the tab stop row. Nothing at the start. */
	export function focusPrevious() {
		roving.focusPrevious();
	}

	export function focusFirst() {
		roving.focusFirst();
	}

	export function focusLast() {
		roving.focusLast();
	}
</script>

<!-- WebKit drops list semantics from a list without bullets unless it has the role. -->
<ul
	bind:this={ref}
	{...rest}
	{@attach roving.attach}
	class={['palta-list-row-list', className]}
	data-slot="list-row-list"
	role="list"
	aria-label={rest['aria-labelledby'] ? undefined : (label ?? rest['aria-label'])}
>
	{@render children?.()}
</ul>
