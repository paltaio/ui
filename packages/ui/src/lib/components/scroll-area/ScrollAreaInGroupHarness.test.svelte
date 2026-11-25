<!--
An element marked `data-focus-scroll` 200px tall, a line of text 40px high at its top and a
vertical ScrollArea 80px tall at its bottom, inside a plain scroller 300px tall with 200px above
the marked element and 400px below it.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import ScrollArea from './ScrollArea.svelte';
</script>

<input aria-label="Start" />

<div
	data-testid="outer"
	style="overflow: auto; inline-size: 240px; block-size: 300px; margin-block-start: 40px"
>
	<div style:block-size="200px"></div>
	<div
		data-focus-scroll
		style="display: flex; flex-direction: column; justify-content: space-between; block-size: 200px"
	>
		<p style="margin: 0; block-size: 40px">Backup log</p>
		<ScrollArea data-testid="area" style="block-size: 80px">
			<div style="padding: 0 8px 40px">
				<span data-testid="spacer" style:display="block"></span>
				<Button>Retry</Button>
			</div>
		</ScrollArea>
	</div>
	<div style:block-size="400px"></div>
</div>

<div style:block-size="2000px"></div>
