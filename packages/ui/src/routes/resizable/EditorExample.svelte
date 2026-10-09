<!--
@component
An editor above a terminal with a grip on the handle. Collapsed, the terminal keeps its tab header,
and a tab opens it again.
-->
<script lang="ts">
	import { Resizable, type ResizableState } from '#lib';
	import Code from './Code.svelte';
	import Frame from './Frame.svelte';
	import Terminal from './Terminal.svelte';

	let collapsed = $state(false);
	let terminalState: ResizableState = $state('expanded');
	/** The height of the tab header, and of the split it sits in, in pixels. */
	let header = $state(0);
	let split = $state(0);
	/** Collapsed, the terminal keeps its tab header, in percent of the split. */
	const strip = $derived(split ? (header / split) * 100 : 0);
</script>

<Frame size="short" bind:height={split}>
	<Resizable.Group direction="vertical">
		<Resizable.Panel minSize={20}>
			<Code />
		</Resizable.Panel>
		<Resizable.Handle aria-label="Resize terminal" grip="near" />
		<Resizable.Panel
			defaultSize={35}
			minSize={15}
			maxSize={80}
			collapsible
			collapsedSize={strip}
			bind:collapsed
			bind:state={terminalState}
		>
			<Terminal bind:header onopen={() => (collapsed = false)} />
		</Resizable.Panel>
	</Resizable.Group>
	{#snippet note()}
		Terminal state: {terminalState}
	{/snippet}
</Frame>
