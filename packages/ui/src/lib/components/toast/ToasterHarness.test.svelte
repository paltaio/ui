<!--
A Toaster of `queue` in its own place, while `mounted`, under `display: none` with `hidden`. With
`dialog`, an Outer dialog holds an Inner one, open while `open` and `innerOpen` are, both animating
for `dialogDuration`.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import * as Dialog from '../dialog/index.js';
	import type { ToastQueue } from './queue.svelte.js';
	import Toaster from './Toaster.svelte';

	let {
		queue,
		duration,
		mounted = true,
		hidden = false,
		dialog = false,
		open = false,
		innerOpen = false,
		dialogDuration,
		messages
	}: {
		queue?: ToastQueue;
		duration?: number;
		mounted?: boolean;
		hidden?: boolean;
		dialog?: boolean;
		open?: boolean;
		innerOpen?: boolean;
		dialogDuration?: number;
		messages?: Partial<Messages>;
	} = $props();
</script>

<Config {messages}>
	{#if dialog}
		<Dialog.Root {open}>
			<Dialog.Content data-testid="outer" duration={dialogDuration}>
				<Dialog.Title>Outer</Dialog.Title>
				<Dialog.Root open={innerOpen}>
					<Dialog.Content data-testid="inner" duration={dialogDuration}>
						<Dialog.Title>Inner</Dialog.Title>
					</Dialog.Content>
				</Dialog.Root>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
	<div data-testid="place" style:display={hidden ? 'none' : undefined}>
		{#if mounted}
			<Toaster {queue} {duration} />
		{/if}
	</div>
</Config>
