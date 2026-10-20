<script lang="ts">
	import * as DropdownMenu from './index.js';

	let {
		open = $bindable(false),
		finalFocus
	}: {
		open?: boolean;
		/** What the root's `finalFocus` returns: the editor, or null. Unset leaves the prop out. */
		finalFocus?: 'editor' | 'null';
	} = $props();

	let root: ReturnType<typeof DropdownMenu.Root> | undefined = $state();
	let editor: HTMLElement | undefined = $state();

	export function show(focus: 'first' | 'last' | 'content') {
		root?.show(focus);
	}
</script>

<div
	bind:this={editor}
	contenteditable="true"
	role="textbox"
	aria-label="Editor"
	aria-multiline="true"
	tabindex="0"
></div>

<DropdownMenu.Root
	bind:this={root}
	bind:open
	finalFocus={finalFocus === undefined
		? undefined
		: () => (finalFocus === 'editor' ? editor : null)}
>
	<DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
	<DropdownMenu.Content data-testid="content">
		<DropdownMenu.Item>Pin</DropdownMenu.Item>
		<DropdownMenu.Item>Rename</DropdownMenu.Item>
		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger>Move to group</DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent data-testid="sub">
				<DropdownMenu.Item>storefront</DropdownMenu.Item>
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>
		<DropdownMenu.Item>Archive</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
<button type="button">After</button>
