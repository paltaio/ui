<!--
An Escape binding in the document scope, a Popover, and a button whose `onkeydown` prevents every
key.
-->
<script lang="ts">
	import * as Popover from '../components/popover/index.js';
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();

	const prevent = (event: KeyboardEvent) => event.preventDefault();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region {onFire} bindings={[{ shortcut: 'escape' }]} />
	<Popover.Root>
		<Popover.Trigger>Filters</Popover.Trigger>
		<Popover.Content data-testid="content" aria-label="Filters">
			<p>12 runs this week.</p>
		</Popover.Content>
	</Popover.Root>
	<button type="button" onkeydown={prevent}>Prevents</button>
	<button type="button">Outside</button>
</Config>
