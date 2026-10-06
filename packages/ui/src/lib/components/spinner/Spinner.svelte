<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconSpinner } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import './spinner.css';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'role'> {
		/**
		 * Accessible text of the status region. Defaults to the `loading` message.
		 * Screen readers announce changes to a mounted region: keep the Spinner mounted, or change
		 * the text of a region that stays mounted.
		 */
		label?: string;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let { label, class: className, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const text = $derived(label ?? config.messages.loading);
</script>

<span
	bind:this={ref}
	{...rest}
	class={['palta-spinner', className]}
	data-slot="spinner"
	role="status"
>
	<Icon icon={iconSpinner} class="palta-spinner-icon" />
	<span class="palta-spinner-label" data-slot="spinner-label">{text}</span>
</span>
