<!--
@component
A file tree beside an editor above a terminal: a vertical group nested in a horizontal one.
-->
<script lang="ts">
	import { Resizable } from '#lib';
	import Code from './Code.svelte';
	import Files from './Files.svelte';
	import Frame from './Frame.svelte';
	import Terminal from './Terminal.svelte';

	let collapsed = $state(false);
	/** The height of the tab header, and of the split it sits in, in pixels. */
	let header = $state(0);
	let split = $state(0);
	/** Collapsed, the terminal keeps its tab header, in percent of the split. */
	const strip = $derived(split ? (header / split) * 100 : 0);
</script>

<Frame size="short" bind:height={split}>
	<Resizable.Group>
		<Resizable.Panel defaultSize={28} minSize={18} maxSize={45}>
			<Files tree />
		</Resizable.Panel>
		<Resizable.Handle aria-label="Resize files" />
		<Resizable.Panel minSize={30}>
			<Resizable.Group direction="vertical">
				<Resizable.Panel minSize={20}>
					<Code />
				</Resizable.Panel>
				<Resizable.Handle aria-label="Resize terminal" />
				<Resizable.Panel
					defaultSize={40}
					minSize={15}
					maxSize={80}
					collapsible
					collapsedSize={strip}
					bind:collapsed
				>
					<Terminal bind:header onopen={() => (collapsed = false)} />
				</Resizable.Panel>
			</Resizable.Group>
		</Resizable.Panel>
	</Resizable.Group>
</Frame>
