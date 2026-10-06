<script lang="ts">
	import { iconBack, iconForward } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import ButtonGroup from './ButtonGroup.svelte';
</script>

<ButtonGroup aria-label="History">
	<Button icon={iconBack} aria-label="Back" />
	<Button>Today</Button>
	<Button icon={iconForward} aria-label="Forward" />
</ButtonGroup>

<ButtonGroup aria-label="View" variant="ghost" size="sm">
	<Button>Day</Button>
	<Button variant="primary" size="md">Week</Button>
</ButtonGroup>
