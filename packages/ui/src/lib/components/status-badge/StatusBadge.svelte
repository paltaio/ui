<!--
@component
A `Badge` for a state: the status color, the status icon, and the children as the state's name.
Apps map their own states onto the statuses.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type { IconData } from '../../icons/types.js';
	import Badge from '../badge/Badge.svelte';
	import type { BadgeTone } from '../badge/types.js';
	import { statusIcons } from './icons.js';

	interface Props extends Omit<ComponentProps<typeof Badge>, 'tone'> {
		status: BadgeTone;
		/** Replaces the status icon. */
		icon?: IconData;
	}

	let { status, icon, ref = $bindable(null), ...rest }: Props = $props();
</script>

<Badge bind:ref {...rest} tone={status} icon={icon ?? statusIcons[status]} />
