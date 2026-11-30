<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, Checkbox, Dialog, HoverCard, PageHeader, Prose, StatusBadge, Table } from '#lib';
	import { iconQuestion } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const terms = {
		retention:
			'How long a copy stays on fast storage before it moves. Set per backup; the default is 14 days.',
		cold: 'Slower, cheaper storage for older copies. Restoring from it takes up to an hour.',
		restore: 'A copy that passed its checksum and can be restored on its own.'
	};

	const backups = [
		{
			name: 'web-01',
			status: 'Running',
			copies: '3 of 5',
			retries: 0,
			note: '2 copies expired and were removed. 3 remain.'
		},
		{
			name: 'db-01',
			status: 'Read only',
			copies: '5 of 5',
			retries: 2,
			note: 'All 5 copies are kept.'
		},
		{
			name: 'cache-01',
			status: 'Stopped',
			copies: '1 of 5',
			retries: 1,
			note: '4 copies expired and were removed. 1 remains.'
		}
	];

	const limits = '{\n  "copies": 5,\n  "start": "02:00"\n}';

	const snapshots = [
		'web-01, 2026-11-09 02:00',
		'web-01, 2026-11-08 02:00',
		'web-01, 2026-11-07 02:00',
		'web-01, 2026-11-06 02:00'
	];

	const keys = [
		{ name: 'deploy-bot', scope: 'Two projects', expires: 'In 6 days' },
		{ name: 'ci-reader', scope: 'Read only', expires: 'Never' },
		{ name: 'backup-sync', scope: 'All projects', expires: 'In 90 days' }
	];

	const grace =
		'A deleted backup is kept for 7 days before its copies are removed for good. During that time it does not run, does not count toward the storage limit, and its owner or an admin can restore it from the list of deleted backups, with its schedule and settings as they were. After the 7 days the copies go in the next nightly cleanup, and from then on the backup cannot be restored. Its name stays taken until then.';
</script>

<ComponentPage
	name="HoverCard"
	doc="hover-card"
	imports={[
		'Button',
		'Checkbox',
		'Dialog',
		'HoverCard',
		'PageHeader',
		'Prose',
		'StatusBadge',
		'Table'
	]}
>
	<Example title="Terms in text">
		<p class="text" data-testid="terms-text">
			Each backup keeps its copies for the <HoverCard.Root
				><HoverCard.Trigger>retention window</HoverCard.Trigger><HoverCard.Content
					aria-label="Retention window"><p>{terms.retention}</p></HoverCard.Content
				></HoverCard.Root
			>, then moves them to <HoverCard.Root
				><HoverCard.Trigger>cold storage</HoverCard.Trigger><HoverCard.Content
					aria-label="Cold storage"><p>{terms.cold}</p></HoverCard.Content
				></HoverCard.Root
			>. A <HoverCard.Root
				><HoverCard.Trigger>restore point</HoverCard.Trigger><HoverCard.Content
					aria-label="Restore point"><p>{terms.restore}</p></HoverCard.Content
				></HoverCard.Root
			> marks a copy you can return to.
		</p>
	</Example>

	<Example title="Table">
		<div class="table">
			<Table.Root aria-label="Backups">
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head>Copies</Table.Head>
						<Table.Head>
							<HoverCard.Root>
								<HoverCard.Trigger>Retries</HoverCard.Trigger>
								<HoverCard.Content aria-label="Retries">
									<p>Times the last run started again after a failure. A run stops after 3.</p>
								</HoverCard.Content>
							</HoverCard.Root>
						</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each backups as backup (backup.name)}
						<Table.Row>
							<Table.Cell>{backup.name}</Table.Cell>
							<Table.Cell>
								{#if backup.status === 'Read only'}
									<HoverCard.Root>
										<HoverCard.Trigger underline={false} class="badge-term">
											<StatusBadge status="warning">Read only</StatusBadge>
										</HoverCard.Trigger>
										<HoverCard.Content aria-label="Read only">
											<p>Only the owner can change this backup. Others can view and restore it.</p>
										</HoverCard.Content>
									</HoverCard.Root>
								{:else}
									{backup.status}
								{/if}
							</Table.Cell>
							<Table.Cell>
								<HoverCard.Root>
									<HoverCard.Trigger>{backup.copies}</HoverCard.Trigger>
									<HoverCard.Content aria-label={`Copies of ${backup.name}`}>
										<p>{backup.note}</p>
									</HoverCard.Content>
								</HoverCard.Root>
							</Table.Cell>
							<Table.Cell>{backup.retries}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Muted and plain triggers">
		<div class="lines">
			<p class="title">
				web-01 <HoverCard.Root>
					<HoverCard.Trigger underline={false}>Paused</HoverCard.Trigger>
					<HoverCard.Content aria-label="Paused">
						<p>Runs are skipped until someone resumes the backup.</p>
					</HoverCard.Content>
				</HoverCard.Root>
			</p>
			<p class="text">
				Next run <HoverCard.Root>
					<HoverCard.Trigger class="muted">estimated</HoverCard.Trigger>
					<HoverCard.Content aria-label="Estimated">
						<p>From the average length of the last 10 runs.</p>
					</HoverCard.Content>
				</HoverCard.Root> at 02:00
			</p>
		</div>
	</Example>

	<Example title="Rich card">
		<p class="text" data-testid="code-text">
			Limits live in <HoverCard.Root>
				<HoverCard.Trigger><code class="code">backup.json</code></HoverCard.Trigger>
				<HoverCard.Content aria-label="backup.json" width="wide">
					<Prose size="small">
						<p>Sets how many copies to keep and when runs start.</p>
						<pre><code>{limits}</code></pre>
						<p>
							<a href="#fields">Field reference</a>, <a href="#examples">Examples</a>,
							<a href={resolve('/llms.txt')} target="_blank" rel="noopener">Full docs</a>
						</p>
					</Prose>
				</HoverCard.Content>
			</HoverCard.Root> next to the data.
		</p>
	</Example>

	<Example title="List card">
		<p class="text">
			Restores can start from <HoverCard.Root
				><HoverCard.Trigger>4 snapshots</HoverCard.Trigger><HoverCard.Content
					aria-label="Snapshots"
				>
					<Prose size="small">
						<ul>
							{#each snapshots as snapshot (snapshot)}
								<li>{snapshot}</li>
							{/each}
						</ul>
					</Prose>
				</HoverCard.Content></HoverCard.Root
			>.
		</p>
	</Example>

	<Example title="Long text">
		<p class="text">
			Deleted backups wait out a <HoverCard.Root
				><HoverCard.Trigger>grace period</HoverCard.Trigger><HoverCard.Content
					aria-label="Grace period"><p>{grace}</p></HoverCard.Content
				></HoverCard.Root
			>.
		</p>
	</Example>

	<Example title="Long unbroken string">
		<p class="text">
			Paste the <HoverCard.Root>
				<HoverCard.Trigger>full key</HoverCard.Trigger>
				<HoverCard.Content aria-label="Full key">
					<p>
						The key of this backup: 77e9882b561992f69ce9165c0f3a46d2dab3249ec19b49fc2359af9d94e13948
					</p>
				</HoverCard.Content>
			</HoverCard.Root> into the restore form.
		</p>
	</Example>

	<Example title="Symbol trigger">
		<p class="text">
			Max copies: <HoverCard.Root>
				<HoverCard.Trigger aria-label="No limit">-</HoverCard.Trigger>
				<HoverCard.Content aria-label="Max copies">
					<p>No limit is set. Copies are kept until they expire.</p>
				</HoverCard.Content>
			</HoverCard.Root>
		</p>
	</Example>

	<Example title="Checkbox label">
		<label class="check">
			<Checkbox name="verify" />
			<span data-testid="check-text">
				Verify each copy with a <HoverCard.Root>
					<HoverCard.Trigger class="muted">checksum pass</HoverCard.Trigger>
					<HoverCard.Content aria-label="Checksum pass">
						<p>
							The run reads each copy back and compares its checksum with the source. A copy that
							fails is written again once; a second failure ends the run as failed.
						</p>
					</HoverCard.Content>
				</HoverCard.Root>
			</span>
		</label>
	</Example>

	<Example title="Inside a dialog">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Restore options</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Restore options</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<p class="text">
						Restores go to a <HoverCard.Root>
							<HoverCard.Trigger>point in time</HoverCard.Trigger>
							<HoverCard.Content aria-label="Point in time">
								<p>Any minute between the oldest and the newest copy.</p>
							</HoverCard.Content>
						</HoverCard.Root> you pick.
					</p>
				</Dialog.Body>
				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} autofocus>Done</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Help beside a title">
		<div class="frame" data-ring>
			<PageHeader title="Runs" heading={3}>
				{#snippet help()}
					<HoverCard.Root>
						<HoverCard.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									variant="ghost"
									size="sm"
									icon={iconQuestion}
									aria-label="About runs"
								/>
							{/snippet}
						</HoverCard.Trigger>
						<HoverCard.Content aria-label="Runs">
							<Prose size="small">
								<p>
									A run is one execution of a pipeline. Its log, requests and artifacts stay for 30
									days.
								</p>
								<p><a href="#runs-help">Read more</a></p>
							</Prose>
						</HoverCard.Content>
					</HoverCard.Root>
				{/snippet}
			</PageHeader>
		</div>
	</Example>

	<Example title="Help beside a column heading">
		<div class="table">
			<Table.Root>
				<Table.Caption>API keys</Table.Caption>
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head>
							<span class="head">
								Scope
								<HoverCard.Root>
									<HoverCard.Trigger>
										{#snippet child({ props })}
											<Button
												{...props}
												variant="ghost"
												size="sm"
												icon={iconQuestion}
												aria-label="About scope"
											/>
										{/snippet}
									</HoverCard.Trigger>
									<HoverCard.Content aria-label="Scope">
										<p>
											The projects a key can reach, and whether it can change them or only read.
										</p>
									</HoverCard.Content>
								</HoverCard.Root>
							</span>
						</Table.Head>
						<Table.Head>Expires</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each keys as key (key.name)}
						<Table.Row>
							<Table.Cell>{key.name}</Table.Cell>
							<Table.Cell>{key.scope}</Table.Cell>
							<Table.Cell>{key.expires}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.text {
		margin: 0;
	}

	.table {
		inline-size: 100%;
	}

	.lines {
		display: grid;
		gap: var(--palta-space-2);
	}

	.title {
		margin: 0;
		font-weight: var(--palta-weight-strong);
	}

	.code {
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.lines :global(.muted),
	.check :global(.muted) {
		color: var(--palta-color-content-tertiary);
	}

	/* The trigger sits in the middle of the line, where the badge sits on its own. */
	.table :global(.badge-term) {
		display: inline-flex;
		vertical-align: middle;
	}

	.check {
		display: flex;
		gap: var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.check > :global(input[type='checkbox']) {
		margin-block-start: calc((var(--palta-leading-small) - var(--palta-icon-md)) / 2);
	}

	.frame {
		inline-size: 100%;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	/* The gap keeps the button's focus ring off the heading's text. */
	.head {
		display: inline-flex;
		align-items: center;
		gap: calc(var(--palta-focus-width) + var(--palta-focus-offset));
	}
</style>
