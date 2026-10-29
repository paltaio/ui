<!--
Two focus scopes side by side, "Editor" and "Panel", a binding in the document scope, an
"Outside" button, a page scope "Pinned" when `page` has bindings, and a help list of every
definition with its keys. `hotkeys` goes to a `Config` around all of it.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import type { ConfigProps } from '../config/context.js';
	import Kbd from '../components/kbd/Kbd.svelte';
	import Region, { type TestBinding } from './Region.test.svelte';
	import {
		clear,
		closePanel,
		definitions,
		insertLink,
		send,
		tabs,
		toggleLog
	} from './hotkeys.test.utils.js';

	let {
		onFire,
		hotkeys = { platform: 'other' },
		page = []
	}: {
		onFire?: (name: string) => void;
		hotkeys?: ConfigProps['hotkeys'];
		/** Bindings of a `page` scope on the "Pinned" region. */
		page?: TestBinding[];
	} = $props();
</script>

<Config {hotkeys}>
	<Region
		label="Editor"
		scope={{}}
		{onFire}
		bindings={[
			{ shortcut: send },
			{ shortcut: clear },
			{ shortcut: insertLink, options: { inText: true } }
		]}
	>
		<textarea aria-label="Editor text"></textarea>
		<div contenteditable="true" role="textbox" tabindex="0" aria-label="Notes editor"></div>
		<button type="button">Send</button>
		<button type="button">Clear</button>
	</Region>

	<Region
		label="Panel"
		scope={{}}
		{onFire}
		bindings={[{ shortcut: closePanel }, ...tabs.map((tab) => ({ shortcut: tab }))]}
	>
		<textarea aria-label="Panel text"></textarea>
		<button type="button">Close panel</button>
		{#each tabs as tab (tab.id)}
			<button type="button">{tab.label}</button>
		{/each}
	</Region>

	{#if page.length > 0}
		<Region label="Pinned" scope={{ activation: 'page' }} {onFire} bindings={page}>
			<button type="button">Pinned</button>
		</Region>
	{/if}

	<Region {onFire} bindings={[{ shortcut: toggleLog }]} />

	<button type="button">Outside</button>

	<ul data-testid="hotkeys-help">
		{#each definitions as definition (definition.id)}
			<li data-id={definition.id}>{definition.label} <Kbd hotkey={definition} /></li>
		{/each}
	</ul>
</Config>
