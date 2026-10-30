<!--
The actions of a row in a menu, named after the row. `onChoose`, if given, gets the action's name.
-->
<script lang="ts">
	import { Button, DropdownMenu } from '#lib';
	import { iconArchive, iconDelete, iconMore, iconPin, iconRename } from '#lib/icons/index.js';

	let { title, onChoose }: { title: string; onChoose?: (action: string) => void } = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				size="sm"
				variant="ghost"
				icon={iconMore}
				aria-label={`Actions for ${title}`}
			/>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end">
		<DropdownMenu.Item icon={iconRename} onSelect={() => onChoose?.('Rename')}>
			Rename
		</DropdownMenu.Item>
		<DropdownMenu.Item icon={iconPin} onSelect={() => onChoose?.('Pin')}>Pin</DropdownMenu.Item>
		<DropdownMenu.Item icon={iconArchive} onSelect={() => onChoose?.('Archive')}>
			Archive
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item icon={iconDelete} variant="danger" onSelect={() => onChoose?.('Delete')}>
			Delete
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
