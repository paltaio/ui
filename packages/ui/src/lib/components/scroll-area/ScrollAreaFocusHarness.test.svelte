<script lang="ts">
	import Button from '../button/Button.svelte';
	import ScrollArea from './ScrollArea.svelte';

	let {
		orientation = 'horizontal',
		control = 'button',
		viewportClass,
		focusScroll,
		fade
	}: {
		orientation?: 'horizontal' | 'vertical';
		/**
		 * What sits past the spacer, with 40px of content after it. Across, 16px under it keeps it
		 * above the scrollbar.
		 */
		control?: 'button' | 'link' | 'input';
		viewportClass?: string;
		focusScroll?: boolean;
		fade?: boolean;
	} = $props();

	const across = $derived(orientation === 'horizontal');
</script>

<input aria-label="Start" />

<ScrollArea
	{orientation}
	{viewportClass}
	{focusScroll}
	{fade}
	data-testid="area"
	style="inline-size: 200px; margin-block-start: 200px; {across ? '' : 'block-size: 120px'}"
>
	<div
		style:display={across ? 'flex' : 'block'}
		style:inline-size={across ? 'max-content' : undefined}
		style:padding={across ? '8px 40px 16px 0' : '0 8px 40px'}
	>
		<span data-testid="spacer" style:display="block" style:flex="none"></span>
		{#if control === 'button'}
			<Button>Retry</Button>
		{:else if control === 'link'}
			<a href="#log">View log</a>
		{:else}
			<input aria-label="Note" />
		{/if}
	</div>
</ScrollArea>

<div style:block-size="2000px"></div>
