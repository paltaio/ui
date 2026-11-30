<!--
@component
The button that opens and closes the detail of its row: a ghost icon button with a chevron that
points to the end edge while the detail is closed and down while it is open. Place it alone in a
`Table.Cell` of a `Table.Row` with a `detail`.
-->
<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import { findRowDetail } from './table.svelte.js';
	import './table.css';

	interface Props {
		/**
		 * The button's accessible name, such as "Details of web-01". It does not change with the
		 * state.
		 */
		label: string;
		class?: ClassValue;
		ref?: HTMLButtonElement | null;
	}

	let { label, class: className, ref = $bindable(null) }: Props = $props();

	const row = findRowDetail();
	if (!row) throw new Error('`Table.Expand` must be inside a `Table.Row` with a `detail`');
</script>

<Button
	bind:ref
	variant="ghost"
	size="sm"
	icon={iconDown}
	class={['palta-table-expand', className]}
	data-slot="table-expand"
	aria-label={label}
	aria-expanded={row.expanded}
	aria-controls={row.shown ? row.detailId : undefined}
	onclick={() => row.toggle()}
/>
