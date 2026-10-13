<!-- Every part whose default is a plain button, each rendered without `child`. -->
<script lang="ts">
	import * as AlertDialog from '../components/alert-dialog/index.js';
	import * as Collapsible from '../components/collapsible/index.js';
	import * as Dialog from '../components/dialog/index.js';
	import * as DropdownMenu from '../components/dropdown-menu/index.js';
	import FileTrigger from '../components/file-trigger/FileTrigger.svelte';
	import * as Popover from '../components/popover/index.js';
	import * as Tooltip from '../components/tooltip/index.js';

	let { theme, disabled = false }: { theme?: string; disabled?: boolean } = $props();
</script>

<div
	data-theme={theme}
	data-testid="parent"
	style="padding: 16px; background-color: var(--palta-color-surface-card); color: var(--palta-color-content-secondary)"
>
	<Dialog.Root>
		<Dialog.Trigger {disabled}>Rename</Dialog.Trigger>
		<Dialog.Close {disabled}>Close</Dialog.Close>
	</Dialog.Root>
	<AlertDialog.Root>
		<AlertDialog.Trigger {disabled}>Delete</AlertDialog.Trigger>
		<AlertDialog.Cancel {disabled}>Keep it</AlertDialog.Cancel>
		<AlertDialog.Action {disabled}>Delete snapshot</AlertDialog.Action>
	</AlertDialog.Root>
	<Popover.Root>
		<Popover.Trigger {disabled}>Filters</Popover.Trigger>
		<Popover.Close {disabled}>Done</Popover.Close>
	</Popover.Root>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger {disabled}>Sort</DropdownMenu.Trigger>
	</DropdownMenu.Root>
	<Tooltip.Root>
		<Tooltip.Trigger {disabled}>About</Tooltip.Trigger>
	</Tooltip.Root>
	<Collapsible.Root {disabled}>
		<Collapsible.Trigger>Details</Collapsible.Trigger>
	</Collapsible.Root>
	<FileTrigger {disabled} onFiles={() => {}}>Attach files</FileTrigger>
</div>
