<!--
@component
A submenu: holds one `DropdownMenu.SubTrigger` and its `DropdownMenu.SubContent`. Renders no
element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getMenu, MenuState, setMenu } from './dropdown-menu.svelte.js';

	let { children }: { children?: Snippet } = $props();

	const uid = $props.id();
	setMenu(new MenuState(`palta-dropdown-menu-${uid}`, getMenu('DropdownMenu.Sub'), null));
</script>

{@render children?.()}
