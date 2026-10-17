<!--
@component
Starts and stops a gallery reply stream.
-->
<script lang="ts">
	import { Button } from '#lib';
	import type { Reply, Speed, Stream } from '../stream.svelte.js';

	let { stream, reply, speed }: { stream: Stream; reply: Reply; speed: Speed } = $props();
</script>

<Button
	aria-pressed={stream.running ? 'true' : 'false'}
	onclick={() => stream.toggle(reply, speed)}
>
	{stream.running ? 'Stop stream' : 'Start stream'}
</Button>
