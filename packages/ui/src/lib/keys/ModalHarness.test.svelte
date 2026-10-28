<!--
A focus scope "Region" that binds Escape and `mod+enter` around a Dialog whose content holds a
focus scope "Dialog" with its own `mod+enter`; `f2` in a page scope "Pinned" and the backtick in
the document scope.
-->
<script lang="ts">
	import * as Dialog from '../components/dialog/index.js';
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();

	let open = $state(false);
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region
		label="Region"
		scope={{}}
		{onFire}
		bindings={[
			{ name: 'region escape', shortcut: 'escape' },
			{ name: 'region send', shortcut: 'mod+enter' }
		]}
	>
		<button type="button">Region button</button>
		<Dialog.Root bind:open>
			<Dialog.Trigger>Rename</Dialog.Trigger>
			<Dialog.Content data-testid="content">
				<Dialog.Title>Rename</Dialog.Title>
				<Region
					label="Dialog"
					scope={{}}
					{onFire}
					bindings={[{ name: 'dialog save', shortcut: 'mod+enter' }]}
				>
					<button type="button">Save</button>
				</Region>
			</Dialog.Content>
		</Dialog.Root>
	</Region>
	<Region label="Pinned" scope={{ activation: 'page' }} {onFire} bindings={[{ shortcut: 'f2' }]} />
	<Region {onFire} bindings={[{ shortcut: '`' }]} />
	<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
</Config>
