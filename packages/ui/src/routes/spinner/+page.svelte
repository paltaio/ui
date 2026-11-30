<script lang="ts">
	import { Button, Config, Spinner } from '#lib';
	import { iconRefresh } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const sizes = ['caption', 'small', 'body', 'title', 'display'];
</script>

<ComponentPage name="Spinner">
	<Example title="Sizes">
		{#each sizes as size (size)}
			<span class="size" style:font-size={`var(--palta-text-${size})`}>
				<Spinner />
				<code>{size}</code>
			</span>
		{/each}
	</Example>

	<Example title="Inline">
		<p class="text"><Spinner /> Fetching hosts from the inventory</p>
		<p class="text small">Last sync 4m ago <Spinner label="Syncing" /></p>
	</Example>

	<Example title="In a button">
		<Button variant="primary" loading>Save</Button>
		<Button icon={iconRefresh} loading>Refresh</Button>
		<Button icon={iconRefresh} aria-label="Refresh" loading />
	</Example>

	<Example title="Label">
		<span class="row">
			<Spinner label="Restoring snapshot" />
			<code>label="Restoring snapshot"</code>
		</span>
	</Example>

	<Example title="Config messages">
		<Config locale="es" messages={{ loading: 'Cargando' }}>
			<span class="row" lang="es">
				<Spinner />
				<code>{`messages={{ loading: 'Cargando' }}`}</code>
			</span>
		</Config>
	</Example>

	<Example title="Reduced motion">
		<span class="row" data-rm>
			<Spinner />
			<code>data-rm</code>
		</span>
	</Example>
</ComponentPage>

<style>
	/* Stretched to the tallest size, so the names line up under the spinners. */
	.size {
		display: grid;
		grid-template-rows: 1fr auto;
		align-self: stretch;
		place-items: center;
		gap: var(--palta-space-2);
		min-inline-size: var(--palta-space-12);
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-inline-size: 0;
	}

	code {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}

	.text {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	.small {
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	/*
	 * A turning spinner's corners reach past its box while the glyph stays inside it. At the start
	 * of the page's column they would reach past the column.
	 */
	:is(.row, .text) > :global(.palta-spinner) {
		overflow: clip;
	}
</style>
