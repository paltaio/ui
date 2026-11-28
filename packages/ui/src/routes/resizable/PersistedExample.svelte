<!--
@component
A host list beside its details, whose size the user last left is kept in a cookie and passed back
as `hostsSize` when the page loads.
-->
<script lang="ts">
	import { Resizable } from '#lib';
	import Frame from './Frame.svelte';
	import { hostsCookie } from './cookie.js';

	let { hostsSize }: { hostsSize?: number } = $props();

	const hosts = [
		{ name: 'web-01', role: 'Web', load: '0.42' },
		{ name: 'web-02', role: 'Web', load: '0.37' },
		{ name: 'api-01', role: 'API', load: '1.08' },
		{ name: 'db-01', role: 'Database', load: '0.91' },
		{ name: 'cache-01', role: 'Cache', load: '0.12' }
	];

	/** The size the user last left the example at, kept in a cookie. */
	let saved: number | undefined = $state();
	const shown = $derived(saved ?? hostsSize);

	function save(size: number) {
		saved = size;
		document.cookie = `${hostsCookie}=${size}; path=/; max-age=31536000; samesite=lax`;
	}
</script>

<Frame size="shorter">
	<Resizable.Group>
		<Resizable.Panel minSize={30}>
			<table>
				<thead>
					<tr><th>Host</th><th>Role</th><th class="number">Load</th></tr>
				</thead>
				<tbody>
					{#each hosts as host (host.name)}
						<tr>
							<td>{host.name}</td>
							<td>{host.role}</td>
							<td class="number">{host.load}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</Resizable.Panel>
		<Resizable.Handle aria-label="Resize host details" />
		<Resizable.Panel
			defaultSize={38}
			minSize={25}
			maxSize={60}
			size={hostsSize}
			onSizeChange={save}
		>
			<dl>
				<dt>Host</dt>
				<dd>web-01</dd>
				<dt>Uptime</dt>
				<dd>41 days</dd>
				<dt>Kernel</dt>
				<dd>6.8.12</dd>
			</dl>
		</Resizable.Panel>
	</Resizable.Group>
	{#snippet note()}
		Saved width: {shown === undefined ? 'none' : `${shown}%`}
	{/snippet}
</Frame>

<style>
	table {
		inline-size: 100%;
		border-collapse: collapse;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	th {
		color: var(--palta-color-content-tertiary);
		font-weight: var(--palta-weight-medium);
		text-align: start;
	}

	th,
	td {
		padding: var(--palta-space-2) var(--palta-space-3);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-subtle);
		white-space: nowrap;
	}

	.number {
		text-align: end;
		font-variant-numeric: tabular-nums;
	}

	dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		align-items: center;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		padding: var(--palta-space-3) var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		justify-self: start;
		min-inline-size: 0;
		margin: 0;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}

	/*
	 * Forced colors drop the row lines, inset box shadows, so a 1px CanvasText line takes their
	 * place.
	 */
	@media (forced-colors: active) {
		th,
		td {
			position: relative;
		}

		th::after,
		td::after {
			position: absolute;
			inset-inline: 0;
			inset-block-end: 0;
			block-size: 1px;
			background-color: CanvasText;
			content: '';
			pointer-events: none;
		}
	}
</style>
