<script lang="ts">
	import { Button, Collapsible, Icon, Input } from '#lib';
	import { iconDown, iconEntry, iconFiles, iconMarkdown, iconScript } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const interfaces = [
		{ name: 'eth0', address: '10.0.4.21/24' },
		{ name: 'eth1', address: '192.0.2.7/24' },
		{ name: 'wg0', address: '10.88.0.1/16' }
	];

	const timings = [
		{ title: 'Default' },
		{
			title: '600 ms, decelerating curve',
			duration: 600,
			easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)'
		}
	];

	const folders = $state([
		{
			name: 'src',
			open: true,
			files: [
				{ name: 'main.ts', icon: iconScript },
				{ name: 'routes.ts', icon: iconScript },
				{ name: 'session.ts', icon: iconScript }
			]
		},
		{
			name: 'docs',
			open: false,
			files: [
				{ name: 'setup.md', icon: iconMarkdown },
				{ name: 'deploy.md', icon: iconMarkdown }
			]
		},
		{
			name: 'config',
			open: false,
			files: [
				{ name: 'defaults.toml', icon: iconEntry },
				{ name: 'limits.toml', icon: iconEntry }
			]
		}
	]);
</script>

{#snippet pairs()}
	<dl class="pairs">
		{#each interfaces as { name, address } (name)}
			<dt>{name}</dt>
			<dd>{address}</dd>
		{/each}
	</dl>
{/snippet}

<ComponentPage name="Collapsible">
	<div class="examples">
		<Example title="Section with a header row" align="start">
			<Collapsible.Root class="panel">
				<Collapsible.Trigger class="row">
					<span class="title">Network</span>
					<span class="meta">{interfaces.length} interfaces</span>
					<Icon icon={iconDown} class="chevron" />
				</Collapsible.Trigger>
				<Collapsible.Content>
					{@render pairs()}
				</Collapsible.Content>
			</Collapsible.Root>
		</Example>

		<Example title="Grouped list" align="start">
			<div class="tree">
				<ul>
					{#each folders as folder (folder.name)}
						<li>
							<Collapsible.Root bind:open={folder.open}>
								<Collapsible.Trigger class="row">
									<Icon icon={iconDown} class="chevron" />
									<Icon icon={iconFiles} />
									<span class="title">{folder.name}</span>
									<span class="meta">{folder.files.length}</span>
								</Collapsible.Trigger>
								<Collapsible.Content>
									<ul>
										{#each folder.files as file (file.name)}
											<li class="file">
												<Icon icon={file.icon} />
												{file.name}
											</li>
										{/each}
									</ul>
								</Collapsible.Content>
							</Collapsible.Root>
						</li>
					{/each}
				</ul>
			</div>
		</Example>

		<Example title="Long text that page search can open" align="start">
			<Collapsible.Root class="panel">
				<Collapsible.Trigger class="row">
					<span class="title">Maintenance window</span>
					<Icon icon={iconDown} class="chevron" />
				</Collapsible.Trigger>
				<Collapsible.Content>
					<div class="prose">
						<p>
							Updates install every Sunday between 02:00 and 04:00 local time. Each host restarts at
							most once in that window, and hosts in the same group restart one at a time, so a
							group keeps serving while one member is down.
						</p>
						<p>
							Before an update, every host takes a snapshot of its system disk. If a host fails its
							health check after the restart, it rolls back to that snapshot and the update is
							marked as failed for that host only. Snapshots from updates are removed after seven
							days.
						</p>
						<p>
							To skip a week, pause updates for the group before Saturday at 18:00. A paused group
							resumes on its own the following week.
						</p>
					</div>
				</Collapsible.Content>
			</Collapsible.Root>
			<p class="hint">Search the page for "rolls back" while the section is closed.</p>
		</Example>

		<Example title="Content with controls" align="start">
			<Collapsible.Root class="panel">
				<Collapsible.Trigger class="row">
					<span class="title">Proxy</span>
					<Icon icon={iconDown} class="chevron" />
				</Collapsible.Trigger>
				<Collapsible.Content>
					<div class="controls">
						<Input placeholder="http://proxy.internal:3128" aria-label="Proxy address" />
						<Button>Test connection</Button>
					</div>
				</Collapsible.Content>
			</Collapsible.Root>
		</Example>

		<Example title="Button as the trigger" align="start">
			<Collapsible.Root class="options">
				<Collapsible.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" icon={iconDown}>Advanced options</Button>
					{/snippet}
				</Collapsible.Trigger>
				<Collapsible.Content>
					<ul class="settings">
						<li><span>Restart policy</span><span class="meta">On failure</span></li>
						<li><span>Memory limit</span><span class="meta">2 GB</span></li>
						<li><span>Log retention</span><span class="meta">14 days</span></li>
					</ul>
				</Collapsible.Content>
			</Collapsible.Root>
		</Example>

		<Example title="Timing" align="start">
			{#each timings as { title, duration, easing } (title)}
				<Collapsible.Root class="panel">
					<Collapsible.Trigger class="row">
						<span class="title">{title}</span>
						<Icon icon={iconDown} class="chevron" />
					</Collapsible.Trigger>
					<Collapsible.Content {duration} {easing}>
						{@render pairs()}
					</Collapsible.Content>
				</Collapsible.Root>
			{/each}
		</Example>

		<Example title="Disabled">
			<Collapsible.Root class="panel" disabled>
				<Collapsible.Trigger class="row">
					<span class="title">Firewall rules</span>
					<span class="meta">Locked by the group policy</span>
					<Icon icon={iconDown} class="chevron" />
				</Collapsible.Trigger>
				<Collapsible.Content>
					<p class="prose">Inbound traffic is limited to ports 22 and 443.</p>
				</Collapsible.Content>
			</Collapsible.Root>
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.examples :global(.panel),
	.tree {
		inline-size: 100%;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.tree {
		max-inline-size: calc(var(--palta-space-12) * 6);
		padding: var(--palta-space-1);
	}

	.examples :global(.row) {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		inline-size: 100%;
		padding-block: var(--palta-space-2);
		padding-inline: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		cursor: pointer;
		transition: background-color var(--palta-duration-hover) var(--palta-ease-standard);
	}

	.examples :global(.row:focus-visible) {
		outline-offset: var(--palta-focus-offset-inside);
	}

	.tree :global(.row) {
		padding-block: var(--palta-space-1);
		padding-inline: var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.examples :global(.row:disabled) {
		cursor: not-allowed;
	}

	@media (hover: hover) {
		.examples :global(.row:hover:not(:disabled)) {
			background-color: var(--palta-color-state-hover);
		}
	}

	.title {
		font-weight: var(--palta-weight-medium);
	}

	.meta {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.examples :global(.row:disabled .meta) {
		color: inherit;
	}

	.examples :global(.panel .row .meta) {
		margin-inline-start: auto;
	}

	/* Points to the inline end while closed and down while open. */
	.examples :global(.chevron),
	.examples :global(.options [data-state] > .palta-icon) {
		rotate: -90deg;
		transition: rotate var(--palta-duration-panel) var(--palta-ease-standard);
	}

	.examples :global(.chevron:dir(rtl)),
	.examples :global(.options [data-state] > .palta-icon:dir(rtl)) {
		rotate: 90deg;
	}

	.examples :global([data-state='open'] > .chevron),
	.examples :global(.options [data-state='open'] > .palta-icon) {
		rotate: 0deg;
	}

	.examples :global(.panel .chevron) {
		color: var(--palta-color-content-tertiary);
	}

	.examples :global(.panel .title + .chevron) {
		margin-inline-start: auto;
	}

	.tree .meta {
		margin-inline-start: auto;
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		font-variant-numeric: tabular-nums;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.file {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		padding-block: var(--palta-space-1);
		/* Lines the file icon up under the folder name: row padding, chevron, and folder icon. */
		padding-inline-start: calc(var(--palta-space-2) * 3 + 2em);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.pairs {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: var(--palta-space-1) var(--palta-space-6);
		margin: 0;
		padding-block: var(--palta-space-1) var(--palta-space-3);
		padding-inline: var(--palta-space-3);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.pairs dt {
		color: var(--palta-color-content-secondary);
	}

	.pairs dd {
		margin: 0;
		font-family: var(--palta-font-mono);
		font-variant-numeric: tabular-nums;
	}

	.prose {
		display: grid;
		gap: var(--palta-space-3);
		max-inline-size: 65ch;
		padding-block: var(--palta-space-1) var(--palta-space-4);
		padding-inline: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
	}

	.hint {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.controls {
		display: flex;
		gap: var(--palta-space-2);
		max-inline-size: calc(var(--palta-space-12) * 8);
		padding-block: var(--palta-space-1) var(--palta-space-3);
		padding-inline: var(--palta-space-3);
	}

	.examples :global(.options) {
		inline-size: 100%;
	}

	.settings {
		display: grid;
		gap: var(--palta-space-2);
		max-inline-size: calc(var(--palta-space-12) * 7);
		padding-block: var(--palta-space-3) var(--palta-space-1);
		padding-inline: var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.settings li {
		display: flex;
		justify-content: space-between;
		gap: var(--palta-space-4);
	}

	/*
	 * Forced colors drop the rings of the panels and the grouped list, and the rows' hover fill. The
	 * panels and the list take an outline, GrayText on a disabled panel, and a hovered row a
	 * Highlight line inside its box.
	 */
	@media (forced-colors: active) {
		.examples :global(.panel),
		.tree {
			outline: 1px solid CanvasText;
		}

		.examples :global(.panel[data-disabled]) {
			outline-color: GrayText;
		}
	}

	@media (forced-colors: active) and (hover: hover) {
		.examples :global(.row:hover:not(:disabled, :focus-visible)) {
			outline: 1px solid Highlight;
			outline-offset: -1px;
		}
	}
</style>
