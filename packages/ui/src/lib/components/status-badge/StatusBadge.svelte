<!--
@component
A `Badge` for a state: the status glyph in the status color, and the children as the state's name.
Apps map their own states onto the statuses: work that is running or updating is `progress`.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type { IconData } from '../../icons/types.js';
	import Badge from '../badge/Badge.svelte';
	import type { BadgeTone } from '../badge/types.js';
	import { statusIcons } from './icons.js';

	interface Props extends Omit<ComponentProps<typeof Badge>, 'tone'> {
		status: BadgeTone;
		/** Replaces the status glyph. */
		icon?: IconData;
	}

	let { status, icon, class: className, ref = $bindable(null), ...rest }: Props = $props();
</script>

<Badge
	bind:ref
	{...rest}
	class={['palta-status-badge', className]}
	tone={status}
	icon={icon ?? statusIcons[status]}
/>
