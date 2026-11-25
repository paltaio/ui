<!--
A Start field, then a History group in `variant` (soft by default) and a ghost View group.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { iconBack, iconForward } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import ButtonGroup from './ButtonGroup.svelte';

	let { variant }: { variant?: ComponentProps<typeof ButtonGroup>['variant'] } = $props();
</script>

<input aria-label="Start" />

<ButtonGroup aria-label="History" {variant}>
	<Button icon={iconBack} aria-label="Back" />
	<Button>Today</Button>
	<Button icon={iconForward} aria-label="Forward" />
</ButtonGroup>

<ButtonGroup aria-label="View" variant="ghost" size="sm">
	<Button>Day</Button>
	<Button variant="primary" size="md">Week</Button>
</ButtonGroup>
