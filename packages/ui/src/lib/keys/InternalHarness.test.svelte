<!--
A "Widget" group whose scope comes from an internal component, rendered before the app content
inside it: a binding for `mod+s` in the app's nearest scope and an app focus scope "App region".
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import InternalScope from './InternalScope.test.svelte';
	import Region from './Region.test.svelte';

	let {
		gate,
		onFire
	}: {
		/** Read at each keydown: the internal scope is active while `active` is true. */
		gate: { active: boolean };
		onFire?: (name: string) => void;
	} = $props();

	let element: HTMLElement | undefined = $state();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<div bind:this={element} role="group" aria-label="Widget">
		<InternalScope {element} {gate} {onFire} />
		<Region {onFire} bindings={[{ name: 'app save', shortcut: 'mod+s' }]} />
		<Region
			label="App region"
			scope={{}}
			{onFire}
			bindings={[{ name: 'app escape', shortcut: 'escape' }]}
		>
			<button type="button">App button</button>
		</Region>
		<button type="button">Widget button</button>
	</div>
</Config>
