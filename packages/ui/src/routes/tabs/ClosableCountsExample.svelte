<!--
@component
Closable terminal tabs with a dot and a count, the last one cut at the widest a closable tab grows,
with a switch for the glide look. A terminal's dot clears the first time it is opened.
-->
<script lang="ts">
	import { Switch, Tabs } from '#lib';
	import Panel from './Panel.svelte';

	interface Terminal {
		value: string;
		label: string;
		dot?: boolean;
		count?: number;
		markLabel?: string;
	}

	let panel = $state('terminal-1');
	let glide = $state(false);

	const terminals: Terminal[] = $state([
		{ value: 'terminal-1', label: 'Terminal 1' },
		{ value: 'terminal-2', label: 'Terminal 2', dot: true },
		{
			value: 'access-log',
			label: 'tail -f /var/log/nginx/access.log',
			count: 12,
			markLabel: '12 new lines'
		}
	]);

	function select(value: string) {
		panel = value;
		const terminal = terminals.find((terminal) => terminal.value === value);
		if (terminal) terminal.dot = false;
	}

	function close(value: string) {
		const index = terminals.findIndex((terminal) => terminal.value === value);
		if (index !== -1) terminals.splice(index, 1);
	}
</script>

<div class="terminals">
	<Panel fill>
		<Tabs.Root value={panel} onValueChange={select} onClose={close}>
			<div class={['panel-header', glide && 'glide']}>
				<Tabs.List variant={glide ? 'glide' : 'line'} size="sm" aria-label="Terminals with output">
					{#each terminals as terminal (terminal.value)}
						<Tabs.Trigger
							value={terminal.value}
							closable
							dot={terminal.dot}
							count={terminal.count}
							markLabel={terminal.markLabel}
						>
							{terminal.label}
						</Tabs.Trigger>
					{/each}
				</Tabs.List>
			</div>
			{#each terminals as terminal (terminal.value)}
				<Tabs.Content value={terminal.value}>
					<p class="summary">{terminal.label} on web-01</p>
				</Tabs.Content>
			{/each}
		</Tabs.Root>
	</Panel>
	<label class="option">
		<Switch size="sm" bind:checked={glide} />
		Glide
	</label>
</div>

<style>
	.terminals {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	/* Outranks Panel's header padding. */
	.terminals .panel-header.glide {
		padding: var(--palta-space-2);
	}

	.summary {
		padding: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.option {
		display: inline-flex;
		align-items: center;
		gap: var(--palta-space-2);
		justify-self: start;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
