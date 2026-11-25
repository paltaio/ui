<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, ButtonGroup, Card, DropdownMenu } from '#lib';
	import {
		iconBack,
		iconClose,
		iconDelete,
		iconDown,
		iconDownload,
		iconEdit,
		iconForward,
		iconRefresh
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const backups = [
		{ name: 'nightly-2026-11-17' },
		{ name: 'weekly-2026-11-16' },
		{ name: 'manual-2026-11-10', lockedUntil: '2026-12-10' }
	];
</script>

{#snippet dangerSoft(surface: string)}
	<ul class="rows">
		{#each backups as backup (backup.name)}
			{@const noteId = `${surface}-${backup.name}-locked`}
			<li class="row">
				<span class="name">{backup.name}</span>
				<span class="row-end">
					<span class="actions">
						<Button size="sm" aria-label="Download {backup.name}">Download</Button>
						<Button size="sm" aria-label="Restore {backup.name}">Restore</Button>
						<Button
							size="sm"
							variant="danger-soft"
							disabled={Boolean(backup.lockedUntil)}
							aria-label="Delete {backup.name}"
							aria-describedby={backup.lockedUntil ? noteId : undefined}
						>
							Delete
						</Button>
					</span>
					{#if backup.lockedUntil}
						<span class="label" id={noteId}>Locked until {backup.lockedUntil}</span>
					{/if}
				</span>
			</li>
		{/each}
	</ul>
	<div class="actions">
		<Button variant="danger-soft" icon={iconDelete}>Delete backup</Button>
		<Button variant="danger-soft" icon={iconDelete} loading>Delete backup</Button>
	</div>
{/snippet}

{#snippet denseRows()}
	<div class="dense-row">
		<span class="label">Small, 8px apart</span>
		<div class="dense">
			<Button size="sm" variant="ghost" icon={iconEdit} aria-label="Edit" />
			<Button size="sm" variant="ghost" icon={iconDownload} aria-label="Download" />
			<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Refresh" />
			<Button size="sm" variant="ghost" icon={iconClose} aria-label="Close" />
		</div>
	</div>
	<div class="dense-row">
		<span class="label">Medium, 6px apart</span>
		<div class="dense" style:gap="6px">
			<Button variant="ghost" icon={iconEdit} aria-label="Edit" />
			<Button variant="ghost" icon={iconDownload} aria-label="Download" />
			<Button variant="ghost" icon={iconRefresh} aria-label="Refresh" />
			<Button variant="ghost" icon={iconClose} aria-label="Close" />
		</div>
	</div>
	<div class="dense-row">
		<span class="label">Small, 16px apart</span>
		<div class="dense" style:gap="var(--palta-space-4)">
			<Button size="sm" variant="ghost" icon={iconEdit} aria-label="Edit" />
			<Button size="sm" variant="ghost" icon={iconDownload} aria-label="Download" />
			<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Refresh" />
			<Button size="sm" variant="ghost" icon={iconClose} aria-label="Close" />
		</div>
	</div>
{/snippet}

<ComponentPage name="Button" imports={['Button', 'ButtonGroup', 'DropdownMenu']}>
	<Example title="Variants">
		<Button variant="primary">Primary</Button>
		<Button variant="soft">Soft</Button>
		<Button variant="ghost">Ghost</Button>
		<Button variant="danger">Danger</Button>
		<Button variant="danger-soft">Danger soft</Button>
	</Example>

	<Example title="Sizes">
		<Button variant="primary" size="sm">Small</Button>
		<Button variant="primary">Medium</Button>
		<Button variant="soft" size="sm">Small</Button>
		<Button variant="soft">Medium</Button>
	</Example>

	<Example title="With icon">
		<Button variant="soft" icon={iconDownload}>Download</Button>
		<Button variant="primary" icon={iconDownload}>Download</Button>
	</Example>

	<Example title="Icon only">
		<Button variant="ghost" icon={iconEdit} aria-label="Edit" />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" />
		<Button variant="primary" icon={iconEdit} aria-label="Edit" />
		<Button variant="ghost" size="sm" icon={iconClose} aria-label="Close" />
		<Button variant="soft" size="sm" icon={iconClose} aria-label="Close" />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" loading />
		<Button variant="soft" icon={iconEdit} aria-label="Edit" disabled />
	</Example>

	<Example title="Group">
		<ButtonGroup aria-label="History">
			<Button icon={iconBack} aria-label="Back" />
			<Button>Today</Button>
			<Button icon={iconForward} aria-label="Forward" />
		</ButtonGroup>
		<ButtonGroup aria-label="View" size="sm">
			<Button>Day</Button>
			<Button>Week</Button>
			<Button>Month</Button>
		</ButtonGroup>
		<ButtonGroup aria-label="File" variant="ghost">
			<Button icon={iconEdit} aria-label="Edit" />
			<Button icon={iconDownload} aria-label="Download" />
			<Button icon={iconClose} aria-label="Close" />
		</ButtonGroup>
	</Example>

	<Example title="Split button">
		<ButtonGroup aria-label="Deploy" variant="primary">
			<Button>Deploy</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconDown} aria-label="More deploy options" />
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item>Deploy to staging</DropdownMenu.Item>
					<DropdownMenu.Item>Deploy a preview</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item>Roll back</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</ButtonGroup>
		<ButtonGroup aria-label="Export">
			<Button>Export</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconDown} aria-label="More export options" />
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item>Export as CSV</DropdownMenu.Item>
					<DropdownMenu.Item>Export as JSON</DropdownMenu.Item>
					<DropdownMenu.Item>Export as PDF</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</ButtonGroup>
	</Example>

	<Example title="Disabled and loading">
		<Button variant="primary" disabled>Save</Button>
		<Button variant="soft" disabled>Save</Button>
		<Button variant="primary" loading>Save</Button>
		<Button variant="soft" loading>Save</Button>
	</Example>

	<Example title="Link">
		<Button variant="soft" href={resolve('/tokens')}>Tokens</Button>
		<Button variant="soft" href={resolve('/tokens')} disabled>Tokens</Button>
	</Example>

	<Example title="Danger soft" align="start">
		<div class="surfaces">
			<div class="column">{@render dangerSoft('plain')}</div>
			<Card.Root>
				<Card.Section><div class="column">{@render dangerSoft('card')}</div></Card.Section>
			</Card.Root>
		</div>
	</Example>

	<Example title="Dense rows" align="start">
		<div class="surfaces">
			<div class="column">{@render denseRows()}</div>
			<Card.Root>
				<Card.Section><div class="column">{@render denseRows()}</div></Card.Section>
			</Card.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.surfaces {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-6);
		inline-size: min(100%, 36rem);
	}

	.column {
		display: grid;
		gap: var(--palta-space-4);
	}

	.rows {
		display: grid;
		gap: var(--palta-space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	.dense-row {
		display: grid;
		gap: var(--palta-space-1);
	}

	/* The note under the actions ends under the Delete it explains. */
	.row-end {
		display: grid;
		justify-items: end;
		gap: var(--palta-space-1);
	}

	.label {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	.name {
		color: var(--palta-color-content-primary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.actions,
	.dense {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}
</style>
