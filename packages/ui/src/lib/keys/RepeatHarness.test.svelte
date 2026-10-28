<!--
A focus scope "Outer" whose Escape fires on held keys, around "Inner", whose Escape does not.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region
		label="Outer"
		scope={{}}
		{onFire}
		bindings={[{ name: 'outer', shortcut: 'escape', options: { repeat: true } }]}
	>
		<Region label="Inner" scope={{}} {onFire} bindings={[{ name: 'inner', shortcut: 'escape' }]}>
			<button type="button">Inner button</button>
		</Region>
	</Region>
</Config>
