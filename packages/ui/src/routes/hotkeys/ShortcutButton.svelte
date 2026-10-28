<!--
@component
A button whose tooltip shows its shortcut's keys, with the binding's `aria-keyshortcuts`.
-->
<script lang="ts">
	import { Button, Kbd, Tooltip, type HotkeyBinding, type HotkeyDefinition } from '#lib';

	let {
		definition,
		binding,
		pressed,
		onclick
	}: {
		definition: HotkeyDefinition;
		binding: HotkeyBinding;
		pressed?: boolean;
		onclick: () => void;
	} = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				size="sm"
				aria-pressed={pressed}
				aria-keyshortcuts={binding.keyshortcuts}
				{onclick}>{definition.label}</Button
			>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>{definition.label} <Kbd hotkey={definition} /></Tooltip.Content>
</Tooltip.Root>
