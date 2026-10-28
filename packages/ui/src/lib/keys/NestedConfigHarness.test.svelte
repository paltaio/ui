<!--
Two focus scopes that bind `1`, "Quiet" inside a `Config` that turns character keys off and
"Loud" beside it, and `Kbd` for one definition inside a `Config` that remaps it and outside it.
-->
<script lang="ts">
	import Kbd from '../components/kbd/Kbd.svelte';
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';
	import { send } from './hotkeys.test.utils.js';

	let { onFire }: { onFire?: (name: string) => void } = $props();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Config hotkeys={{ characterKeys: false }}>
		<Region label="Quiet" scope={{}} {onFire} bindings={[{ name: 'quiet', shortcut: '1' }]}>
			<button type="button">Quiet</button>
		</Region>
	</Config>
	<Region label="Loud" scope={{}} {onFire} bindings={[{ name: 'loud', shortcut: '1' }]}>
		<button type="button">Loud</button>
	</Region>
	<Config hotkeys={{ remap: { [send.id]: 'alt+enter' } }}>
		<span data-testid="remapped"><Kbd hotkey={send} /></span>
	</Config>
	<span data-testid="default"><Kbd hotkey={send} /></span>
</Config>
