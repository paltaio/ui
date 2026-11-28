<!--
A Start field, a key cap for a hotkey with a backtick, and a menu button with one item, Search, that
shows the same hotkey as key caps. The keys are those of a platform other than Apple's.
-->
<script module lang="ts">
	import { defineHotkey } from '../../keys/shortcut.js';

	const search = defineHotkey({ id: 'menu.search', keys: 'mod+`', label: 'Search' });
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Kbd from './Kbd.svelte';
</script>

<input aria-label="Start" />

<Config hotkeys={{ platform: 'other' }}>
	<p data-testid="rest" style="zoom: 4"><Kbd hotkey={search} /></p>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
		<DropdownMenu.Content>
			<DropdownMenu.Item shortcut={search}>Search</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</Config>
