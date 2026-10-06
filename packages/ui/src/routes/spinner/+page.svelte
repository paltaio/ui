<script lang="ts">
	import { Config, Spinner } from '#lib';
</script>

<svelte:head>
	<title>Spinner - palta-ui</title>
</svelte:head>

<h1>Spinner</h1>

<h2>Sizes</h2>
<p class="row">
	<span style:font-size="0.75rem"><Spinner /></span>
	<span style:font-size="1rem"><Spinner /></span>
	<span style:font-size="1.5rem"><Spinner /></span>
	<span style:font-size="2rem"><Spinner /></span>
</p>

<h2>Inline</h2>
<p><Spinner /> Fetching devices</p>

<h2>Label</h2>
<p><Spinner label="Saving" /> <code>label="Saving"</code></p>

<h2>Config messages</h2>
<Config locale="es" messages={{ loading: 'Cargando' }}>
	<p><Spinner /> <code>messages.loading = 'Cargando'</code></p>
</Config>

<h2>Reduced motion</h2>
<p data-rm><Spinner /> <code>[data-rm]</code></p>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
</style>
