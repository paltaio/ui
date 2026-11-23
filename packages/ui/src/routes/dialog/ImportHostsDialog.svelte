<!--
@component
A wide dialog of fixed height with tabs in its header and a body per panel, so the tab list and the
footer stay in place whatever the panel holds. Below the compact breakpoint it is a bottom sheet.
-->
<script lang="ts">
	import { Button, CopyButton, Dialog, Field, Input, Tabs } from '#lib';
	import { iconServer } from '#lib/icons/index.js';
	import { found } from './hosts.js';
	import NativeSelect from './NativeSelect.svelte';
	import './rows.css';

	let open = $state(false);
	const command = 'getent hosts web-07 web-08 web-09 > hosts.txt';
	const tabs = [
		{ value: 'file', label: 'From a file' },
		{ value: 'network', label: 'From the network' },
		{ value: 'schedule', label: 'Schedule' },
		{ value: 'notes', label: 'Notes' }
	];
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconServer}>Import hosts</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content size="lg" height="fixed" closeButton sheetBelow="compact">
		<form
			onsubmit={(event) => {
				event.preventDefault();
				open = false;
			}}
		>
			<Tabs.Root value="file">
				<Dialog.Header>
					<Dialog.Title>Import hosts</Dialog.Title>
					<Dialog.Description>New hosts join the group web and its updates.</Dialog.Description>
					<Tabs.List size="sm" aria-label="Ways to import">
						{#each tabs as { value, label } (value)}
							<Tabs.Trigger {value}>{label}</Tabs.Trigger>
						{/each}
					</Tabs.List>
				</Dialog.Header>
				<Tabs.Content value="file" keepMounted>
					<Dialog.Body>
						<div class="stack">
							<p>
								This command looks up each host by name and writes the results to a file, one host
								per line: an address, then its name.
							</p>
							<Field label="Command">
								{#snippet child({ props })}
									<Input {...props} value={command} readonly class="command">
										{#snippet end()}
											<CopyButton value={command} label="Copy command" />
										{/snippet}
									</Input>
								{/snippet}
							</Field>
						</div>
					</Dialog.Body>
				</Tabs.Content>
				<Tabs.Content value="network" keepMounted>
					<Dialog.Body label="Hosts found">
						<p class="summary">{found.length} hosts answered on 10.0.4.0/24.</p>
						<ul class="dialog-rows">
							{#each found as { address, name, status } (address)}
								<li>
									<span class="address">{address}</span>
									<span class="text">{name}</span>
									<span class="meta">{status}</span>
								</li>
							{/each}
						</ul>
					</Dialog.Body>
				</Tabs.Content>
				<Tabs.Content value="schedule" keepMounted>
					<Dialog.Body>
						<div class="stack">
							<Field label="Repeat">
								{#snippet child({ props })}
									<NativeSelect
										{props}
										name="repeat"
										options={['Every night', 'Every Sunday', 'Never']}
									/>
								{/snippet}
							</Field>
							<Field label="Time">
								{#snippet child({ props })}
									<NativeSelect {props} name="time" options={['01:00', '02:30', '04:00']} />
								{/snippet}
							</Field>
							<Field label="Time zone">
								{#snippet child({ props })}
									<NativeSelect
										{props}
										name="zone"
										options={['UTC', 'Europe/Madrid', 'America/Santiago']}
									/>
								{/snippet}
							</Field>
							<Field label="Network" description="An address range in CIDR notation.">
								{#snippet child({ props })}
									<Input {...props} name="network" value="10.0.4.0/24" />
								{/snippet}
							</Field>
							<Field label="Add new hosts to a group only after they pass its health checks">
								{#snippet child({ props })}
									<input {...props} type="checkbox" class="palta-checkbox" name="checked" checked />
								{/snippet}
							</Field>
						</div>
					</Dialog.Body>
				</Tabs.Content>
				<Tabs.Content value="notes" keepMounted>
					<Dialog.Body>
						<ul class="notes">
							<li>Hosts already in another group stay there.</li>
							<li>An imported host takes a snapshot before its first update.</li>
							<li>Imports show in the group's activity, with who started them.</li>
						</ul>
					</Dialog.Body>
				</Tabs.Content>
			</Tabs.Root>
			<Dialog.Footer>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props}>Cancel</Button>
					{/snippet}
				</Dialog.Close>
				<Button type="submit" variant="primary">Import</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<style>
	p {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	.stack :global(.command) {
		font-family: var(--palta-font-mono);
	}

	.stack {
		display: grid;
		gap: var(--palta-space-4);
	}

	.summary {
		margin-block-end: var(--palta-space-2);
	}

	.address {
		flex: none;
		inline-size: 7rem;
		font-variant-numeric: tabular-nums;
	}

	.notes {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
	}
</style>
