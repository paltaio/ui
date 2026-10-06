<!--
@component
A `Badge` for a state: the status color, the status icon, and the children as the state's name.
Apps map their own states onto the statuses.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import {
		iconStatusDanger,
		iconStatusDisabled,
		iconStatusInfo,
		iconStatusNeutral,
		iconStatusSuccess,
		iconStatusWarning
	} from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import Badge from '../badge/Badge.svelte';
	import type { BadgeTone } from '../badge/types.js';

	interface Props extends Omit<ComponentProps<typeof Badge>, 'tone'> {
		status: BadgeTone;
		/** Replaces the status icon. */
		icon?: IconData;
	}

	let { status, icon, ref = $bindable(null), ...rest }: Props = $props();

	const icons: Record<BadgeTone, IconData> = {
		neutral: iconStatusNeutral,
		success: iconStatusSuccess,
		info: iconStatusInfo,
		warning: iconStatusWarning,
		danger: iconStatusDanger,
		disabled: iconStatusDisabled
	};
</script>

<Badge bind:ref {...rest} tone={status} icon={icon ?? icons[status]} />
