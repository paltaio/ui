<!--
@component
Sheets with a header, a body that scrolls and a footer: one from the end edge and one from the
bottom, with a grab bar and a fixed height.
-->
<script lang="ts">
	import { Button, Dialog, type DialogSide } from '#lib';
	import { iconConsole } from '#lib/icons/index.js';
	import { events, files } from './panel.js';
	import './rows.css';

	const sheets: { label: string; side: DialogSide }[] = [
		{ label: 'End sheet', side: 'end' },
		{ label: 'Bottom sheet', side: 'bottom' }
	];
	const hosts = [
		{ name: 'web-01', result: 'Updated, health checks passed' },
		{ name: 'web-02', result: 'Updated, health checks passed' },
		{ name: 'web-03', result: 'Updated, health checks passed' },
		{ name: 'api-01', result: 'Updated, health checks passed' }
	];
</script>

{#each sheets as { label, side } (side)}
	<Dialog.Root>
		<Dialog.Trigger>
			{#snippet child({ props })}
				<Button {...props} icon={iconConsole}>{label}</Button>
			{/snippet}
		</Dialog.Trigger>
		<Dialog.Content
			{side}
			handle={side === 'bottom'}
			height={side === 'bottom' ? 'fixed' : 'fit'}
			closeButton
		>
			<Dialog.Header>
				<Dialog.Title>Deploy details</Dialog.Title>
				<Dialog.Description>4.18.2, started 14:02 on 4 hosts.</Dialog.Description>
			</Dialog.Header>
			<Dialog.Body label="Deploy 4.18.2">
				<h3>Hosts</h3>
				<ul class="dialog-rows">
					{#each hosts as { name, result } (name)}
						<li><span class="name">{name}</span><span class="text">{result}</span></li>
					{/each}
				</ul>
				<h3>Events</h3>
				<ol class="dialog-rows">
					{#each events as { time, text } (time)}
						<li><time class="meta">{time}</time><span class="text">{text}</span></li>
					{/each}
				</ol>
				<h3>Files</h3>
				<ul class="dialog-rows">
					{#each files as { path, size } (path)}
						<li><span class="text">{path}</span><span class="meta">{size}</span></li>
					{/each}
				</ul>
			</Dialog.Body>
			<Dialog.Footer>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props}>Done</Button>
					{/snippet}
				</Dialog.Close>
				<Button variant="primary">Deploy again</Button>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>
{/each}

<style>
	h3 {
		margin: var(--palta-space-4) 0 var(--palta-space-1);
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-strong);
	}

	h3:first-child {
		margin-block-start: 0;
	}
</style>
