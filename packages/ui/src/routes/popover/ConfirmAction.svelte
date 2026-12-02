<!--
@component
Two hosts, each with a Restart button that asks in a popover, one below its trigger and one above.
With Fail the request checked, Restart shows its error in the footer and the popover stays open.
-->
<script lang="ts">
	import { Button, Field, Popover, type PopoverSide } from '#lib';
	import './rows.css';

	interface Row {
		name: string;
		region: string;
		side: PopoverSide;
		open: boolean;
		pending: boolean;
		error: string;
		/** Counts requests, so only the latest one changes the popover. */
		request: number;
	}

	const host = (name: string, side: PopoverSide): Row => ({
		name,
		region: 'eu-west',
		side,
		open: false,
		pending: false,
		error: '',
		request: 0
	});
	const rows = $state([host('web-01', 'bottom'), host('db-01', 'top')]);
	let fail = $state(false);

	/**
	 * A request from before the popover last opened or closed no longer changes it. A close leaves
	 * the content as it is through the exit; an open starts clear.
	 */
	function openChange(row: Row, open: boolean) {
		row.request++;
		if (!open) return;
		row.pending = false;
		row.error = '';
	}

	async function restart(row: Row) {
		const id = ++row.request;
		const fails = fail;
		row.pending = true;
		row.error = '';
		await new Promise((resolve) => setTimeout(resolve, 800));
		if (id !== row.request) return;
		row.pending = false;
		if (fails) row.error = 'The host did not respond. Nothing was restarted.';
		else row.open = false;
	}
</script>

<div class="popover-column">
	<ul class="popover-list" aria-label="Hosts to restart">
		{#each rows as row (row.name)}
			{#snippet note()}
				<p class="error" role="alert">{row.error}</p>
			{/snippet}
			<li>
				<span class="popover-mono">{row.name}</span>
				<span class="popover-meta">{row.region}</span>
				<Popover.Root bind:open={row.open} onOpenChange={(open) => openChange(row, open)}>
					<Popover.Trigger>
						{#snippet child({ props })}
							<Button {...props} size="sm" aria-label={`Restart ${row.name}`}>Restart</Button>
						{/snippet}
					</Popover.Trigger>
					<Popover.Content side={row.side} align="end" style="inline-size: 18rem">
						<Popover.Title>Restart {row.name}?</Popover.Title>
						<Popover.Description>
							Open sessions on the host end. It is back in about a minute.
						</Popover.Description>
						<Popover.Footer start={row.error ? note : undefined}>
							<Popover.Close>
								{#snippet child({ props })}
									<Button {...props}>Cancel</Button>
								{/snippet}
							</Popover.Close>
							<Button variant="primary" loading={row.pending} onclick={() => restart(row)}>
								Restart
							</Button>
						</Popover.Footer>
					</Popover.Content>
				</Popover.Root>
			</li>
		{/each}
	</ul>
	<Field label="Fail the request">
		{#snippet child({ props })}
			<input {...props} type="checkbox" class="palta-checkbox" bind:checked={fail} />
		{/snippet}
	</Field>
</div>

<style>
	.error {
		color: var(--palta-color-status-danger);
	}
</style>
