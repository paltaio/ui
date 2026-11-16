<!--
@component
A row. Renders a `<tr>`. In `Table.Body` it fills on hover, and while `selected` it takes the
selected fill with a lit top and a ring. A body row created with `enter` grows in from no height
while its cells fade in.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { AnimationEventHandler, ClassValue, HTMLAttributes } from 'svelte/elements';
	import '../../motion/enter.css';
	import { setRowEnter } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'class' | 'aria-selected'> {
		/** Sets `aria-selected`. Leave it unset on rows that cannot be selected. */
		selected?: boolean;
		/**
		 * Read when the row is created. In `Table.Body` the row then grows from no height to its
		 * own while its cells fade in and settle, and the content after the table moves with it.
		 */
		enter?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableRowElement | null;
	}

	let {
		selected,
		enter = false,
		class: className,
		children,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const enters = untrack(() => enter);
	setRowEnter(enters);

	/** Set from creation until the row's own animation ends. */
	let entering = $state(enters);

	const end: AnimationEventHandler<HTMLTableRowElement> = (event) => {
		onanimationend?.(event);
		if (
			event.target === event.currentTarget &&
			(event.animationName === 'palta-table-row-grow' ||
				event.animationName === 'palta-enter-still')
		)
			entering = false;
	};
</script>

<tr
	bind:this={ref}
	{...rest}
	class={['palta-table-row', className]}
	data-slot="table-row"
	data-entering={entering ? '' : undefined}
	aria-selected={selected}
	onanimationend={end}
>
	{@render children?.()}
</tr>
