<!--
Two page scopes that bind the backtick: "Framed" attached to the body of an iframe's document,
then "Main" attached to an element of this document.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();

	let frame: HTMLIFrameElement | undefined = $state();
	let main: HTMLElement | undefined = $state();
	const framed = $derived(frame?.contentDocument?.body ?? undefined);
</script>

<Config hotkeys={{ platform: 'other' }}>
	<iframe bind:this={frame} title="Frame"></iframe>
	<div bind:this={main}>
		<button type="button">Outside</button>
	</div>
	{#if main}
		<Region
			attachTo={main}
			scope={{ activation: 'page' }}
			{onFire}
			bindings={[{ name: 'main', shortcut: '`' }]}
		/>
	{/if}
	{#if main && framed}
		<Region
			attachTo={framed}
			scope={{ activation: 'page' }}
			{onFire}
			bindings={[{ name: 'framed', shortcut: '`' }]}
		/>
	{/if}
</Config>
