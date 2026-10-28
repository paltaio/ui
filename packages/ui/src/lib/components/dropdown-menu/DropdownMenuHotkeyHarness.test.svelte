<!--
An open menu whose item shows the keys of a hotkey definition, off Apple platforms.
-->
<script module lang="ts">
	import { defineHotkey } from '../../keys/shortcut.js';

	export const rename = defineHotkey({ id: 'menu.rename', keys: 'mod+e', label: 'Rename' });
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import * as DropdownMenu from './index.js';
</script>

<Config hotkeys={{ platform: 'other' }}>
	<DropdownMenu.Root open>
		<DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
		<DropdownMenu.Content>
			<DropdownMenu.Item shortcut={rename}>Rename</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</Config>
