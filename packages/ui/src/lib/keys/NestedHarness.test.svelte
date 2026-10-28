<!--
Scopes that all bind Escape: "Outer" around "Inner", "Gated" active only while `gate.active` is
true, and "Pinned", a page scope. Inner's handler passes the key on while `gate.pass` is true.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let {
		onFire,
		gate = { pass: false, active: true }
	}: {
		onFire?: (name: string) => void;
		/** Read at each keydown. */
		gate?: { pass: boolean; active: boolean };
	} = $props();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region label="Outer" scope={{}} {onFire} bindings={[{ name: 'outer', shortcut: 'escape' }]}>
		<button type="button">Outer button</button>
		<Region
			label="Inner"
			scope={{}}
			{onFire}
			bindings={[{ name: 'inner', shortcut: 'escape', passes: () => gate.pass }]}
		>
			<button type="button">Inner button</button>
		</Region>
	</Region>
	<Region
		label="Gated"
		scope={{ when: () => gate.active }}
		{onFire}
		bindings={[{ name: 'gated', shortcut: 'escape' }]}
	>
		<button type="button">Gated button</button>
	</Region>
	<Region
		label="Pinned"
		scope={{ activation: 'page' }}
		{onFire}
		bindings={[{ name: 'pinned', shortcut: 'escape' }]}
	>
		<button type="button">Pinned button</button>
	</Region>
	<button type="button">Outside</button>
</Config>
