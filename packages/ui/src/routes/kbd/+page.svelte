<script lang="ts">
	import { Button, Kbd, Tooltip } from '#lib';
	import { iconSearch } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
</script>

<ComponentPage name="Kbd">
	<Example title="Keys">
		<Kbd>Esc</Kbd>
		<Kbd>Tab</Kbd>
		<Kbd>Enter</Kbd>
		<Kbd>Shift</Kbd>
		<Kbd>/</Kbd>
		<Kbd>K</Kbd>
		<Kbd>⌘</Kbd>
		<Kbd>⇧</Kbd>
		<Kbd>⌥</Kbd>
		<Kbd>↑</Kbd>
	</Example>

	<Example title="Combinations">
		<span><Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd> <Kbd>P</Kbd></span>
		<Kbd>⌘K</Kbd>
		<Kbd>⇧⌘P</Kbd>
	</Example>

	<Example title="In text">
		<p class="text">
			Press <Kbd>/</Kbd> to search the session list, <Kbd>Esc</Kbd> to clear it, and
			<Kbd>Ctrl</Kbd>
			<Kbd>Enter</Kbd> to send the message.
		</p>
	</Example>

	<Example title="In a tooltip">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSearch} aria-keyshortcuts="Control+K">Search</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>Search files <Kbd>Ctrl</Kbd> <Kbd>K</Kbd></Tooltip.Content>
		</Tooltip.Root>
	</Example>
</ComponentPage>

<style>
	.text {
		max-inline-size: 36rem;
		color: var(--palta-color-content-secondary);
	}
</style>
