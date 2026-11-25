<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Config from '../../config/Config.svelte';
	import Time from './Time.svelte';

	type Props = ComponentProps<typeof Time> & {
		now?: Date | number;
		/** Puts the time inside a link. */
		link?: boolean;
		/** Puts the time in a sentence, with a word before it and a period right after it. */
		sentence?: boolean;
	};

	let { now, link = false, sentence = false, ...rest }: Props = $props();
</script>

<!-- The inner Config sets no now, so the time reads the outer one through it. -->
<Config {now}>
	<Config locale="en">
		{#if link}
			<a href="#events">Events, <Time {...rest} /></a>
		{:else if sentence}
			<p data-testid="sentence">Starts <Time {...rest} />.</p>
		{:else}
			<Time {...rest} />
		{/if}
	</Config>
</Config>
