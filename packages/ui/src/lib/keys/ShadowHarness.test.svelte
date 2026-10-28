<!--
A focus scope around an element whose open shadow root holds a button, a binding for the backtick
in the document scope, and a `<dialog>` inside another open shadow root.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();

	const shadow = (html: string) => (host: HTMLElement) => {
		host.attachShadow({ mode: 'open' }).innerHTML = html;
	};
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region label="Widget" scope={{}} {onFire} bindings={[{ name: 'widget', shortcut: 'escape' }]}>
		<div data-testid="widget-host" {@attach shadow('<button type="button">Inside</button>')}></div>
	</Region>
	<Region {onFire} bindings={[{ name: 'log', shortcut: '`' }]} />
	<div
		data-testid="dialog-host"
		{@attach shadow(
			'<dialog aria-label="Shadow dialog"><button type="button">Close</button></dialog>'
		)}
	></div>
</Config>
