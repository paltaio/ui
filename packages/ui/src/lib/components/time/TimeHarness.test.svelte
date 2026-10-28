<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Config from '../../config/Config.svelte';
	import Time from './Time.svelte';

	type Props = ComponentProps<typeof Time> & { now?: Date | number };

	let { now, ...rest }: Props = $props();
</script>

<!-- The inner Config sets no now, so the time reads the outer one through it. -->
<Config {now}>
	<Config locale="en">
		<Time {...rest} />
	</Config>
</Config>
