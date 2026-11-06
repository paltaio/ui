<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import {
		Badge,
		Button,
		Checkbox,
		ContextMenu,
		CopyButton,
		Dialog,
		DropdownMenu,
		Input,
		ListRow,
		ListRowList,
		Message,
		Table
	} from '#lib';
	import {
		iconArchive,
		iconClone,
		iconComment,
		iconDelete,
		iconEntry,
		iconMore,
		iconMove,
		iconPin,
		iconRefresh,
		iconUnpin
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	interface Host {
		name: string;
		group: string;
		status: string;
		pinned: boolean;
		archived: boolean;
	}

	const hosts: Host[] = $state([
		{ name: 'web-01', group: 'storefront', status: 'Running', pinned: true, archived: false },
		{ name: 'web-02', group: 'storefront', status: 'Running', pinned: false, archived: false },
		{ name: 'db-01', group: 'billing-api', status: 'Updating', pinned: false, archived: false },
		{ name: 'cache-01', group: 'edge-cache', status: 'Stopped', pinned: false, archived: true }
	]);

	const selected = new SvelteSet(['web-02']);
	const allSelected = $derived(hosts.every((host) => selected.has(host.name)));
	const someSelected = $derived(!allSelected && hosts.some((host) => selected.has(host.name)));

	let currentHost = $state('web-02');

	interface SharedFile {
		name: string;
		folder: string;
		starred: boolean;
		sharing: string;
	}

	const folders = ['deploy', 'docs', 'backups'];
	const sharing: Record<string, string> = {
		private: 'Only me',
		team: 'Team',
		link: 'Anyone with the link'
	};

	let files: SharedFile[] = $state([
		{ name: 'release.yml', folder: 'deploy', starred: true, sharing: 'team' },
		{ name: 'rollback.md', folder: 'docs', starred: false, sharing: 'private' },
		{ name: 'db-01.tar', folder: 'backups', starred: false, sharing: 'private' }
	]);
	let fileList: HTMLUListElement;
	/** Set by Delete, so the menu gives focus to the list in place of the row going away. */
	let deleted = false;

	function remove(file: SharedFile) {
		deleted = true;
		files = files.filter((entry) => entry !== file);
	}

	function afterDelete() {
		if (!deleted) return undefined;
		deleted = false;
		return fileList;
	}

	interface Note {
		id: number;
		author: string;
		text: string;
	}

	const notes: Note[] = [
		{ id: 1, author: 'Ana', text: 'web-02 failed its health check twice after the deploy.' },
		{ id: 2, author: 'Lee', text: 'It restarted cleanly at 14:02 and has passed since.' }
	];
	let reply = $state('');
	let replyField: HTMLInputElement | null = $state(null);

	function quote(note: Note) {
		reply = `"${note.text}" `;
		replyField?.focus();
	}

	const transcriptText = () => notes.map((note) => `${note.author}: ${note.text}`).join('\n');

	let detailsOpen = $state(false);
</script>

{#snippet hostItems(host: Host)}
	<ContextMenu.Item
		icon={host.pinned ? iconUnpin : iconPin}
		onSelect={() => (host.pinned = !host.pinned)}
	>
		{host.pinned ? 'Unpin' : 'Pin'}
	</ContextMenu.Item>
	<ContextMenu.Item icon={iconRefresh} onSelect={() => (host.status = 'Restarting')}>
		Restart
	</ContextMenu.Item>
	<ContextMenu.Item icon={iconArchive} onSelect={() => (host.archived = !host.archived)}>
		{host.archived ? 'Unarchive' : 'Archive'}
	</ContextMenu.Item>
{/snippet}

{#snippet fileItems(file: SharedFile)}
	<ContextMenu.Item icon={iconEntry}>Open</ContextMenu.Item>
	<ContextMenu.Sub>
		<ContextMenu.SubTrigger icon={iconMove}>Move to</ContextMenu.SubTrigger>
		<ContextMenu.SubContent>
			<ContextMenu.RadioGroup bind:value={file.folder}>
				{#each folders as folder (folder)}
					<ContextMenu.RadioItem value={folder}>{folder}</ContextMenu.RadioItem>
				{/each}
			</ContextMenu.RadioGroup>
		</ContextMenu.SubContent>
	</ContextMenu.Sub>
	<ContextMenu.CheckboxItem bind:checked={file.starred}>Starred</ContextMenu.CheckboxItem>
	<ContextMenu.Separator />
	<ContextMenu.RadioGroup bind:value={file.sharing}>
		<ContextMenu.Label>Shared with</ContextMenu.Label>
		{#each Object.entries(sharing) as [value, label] (value)}
			<ContextMenu.RadioItem {value}>{label}</ContextMenu.RadioItem>
		{/each}
	</ContextMenu.RadioGroup>
	<ContextMenu.Separator />
	<ContextMenu.Item icon={iconDelete} variant="danger" onSelect={() => remove(file)}>
		Delete
	</ContextMenu.Item>
{/snippet}

{#snippet menuButton(label: string)}
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} size="sm" variant="ghost" icon={iconMore} aria-label={label} />
		{/snippet}
	</DropdownMenu.Trigger>
{/snippet}

{#snippet hostButton(host: Host, label = `Actions for ${host.name}`)}
	<DropdownMenu.Root>
		{@render menuButton(label)}
		<DropdownMenu.Content align="end">{@render hostItems(host)}</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

{#snippet fileButton(file: SharedFile)}
	<DropdownMenu.Root finalFocus={afterDelete}>
		{@render menuButton(`Actions for ${file.name}`)}
		<DropdownMenu.Content align="end">{@render fileItems(file)}</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<ComponentPage
	name="ContextMenu"
	doc="context-menu"
	imports={[
		'Badge',
		'Button',
		'Checkbox',
		'ContextMenu',
		'CopyButton',
		'Dialog',
		'DropdownMenu',
		'Input',
		'ListRow',
		'ListRowList',
		'Message',
		'Table'
	]}
>
	<Example title="Transcript" align="start">
		<div class="transcript">
			<ContextMenu.Root>
				<ContextMenu.Trigger>
					<div class="notes">
						{#each notes as note (note.id)}
							<ContextMenu.Root finalFocus={() => replyField}>
								<ContextMenu.Trigger>
									{#snippet child({ props })}
										<Message.Root {...props}>
											<Message.Header>
												<Message.Author>{note.author}</Message.Author>
											</Message.Header>
											<Message.Body>{note.text}</Message.Body>
											<Message.Actions>
												<CopyButton value={note.text} />
												<Button
													size="sm"
													variant="ghost"
													icon={iconComment}
													aria-label="Quote in reply"
													onclick={() => quote(note)}
												/>
											</Message.Actions>
										</Message.Root>
									{/snippet}
								</ContextMenu.Trigger>
								<ContextMenu.Content aria-label="Message actions">
									<ContextMenu.Item
										icon={iconClone}
										onSelect={() => navigator.clipboard.writeText(note.text)}
									>
										Copy
									</ContextMenu.Item>
									<ContextMenu.Item icon={iconComment} onSelect={() => quote(note)}>
										Quote in reply
									</ContextMenu.Item>
								</ContextMenu.Content>
							</ContextMenu.Root>
						{/each}
					</div>
					<div class="reply">
						<Input
							bind:ref={replyField}
							bind:value={reply}
							aria-label="Reply"
							placeholder="Reply"
						/>
						<CopyButton value={transcriptText} label="Copy transcript" />
					</div>
				</ContextMenu.Trigger>
				<ContextMenu.Content aria-label="Transcript actions">
					<ContextMenu.Item
						icon={iconClone}
						onSelect={() => navigator.clipboard.writeText(transcriptText())}
					>
						Copy transcript
					</ContextMenu.Item>
				</ContextMenu.Content>
			</ContextMenu.Root>
		</div>
	</Example>

	<Example title="Table rows" align="start">
		<div class="table-frame">
			<Table.Root aria-label="Hosts">
				<Table.Header>
					<Table.Row>
						<Table.Head>
							<Checkbox
								aria-label="Select all hosts"
								checked={allSelected}
								indeterminate={someSelected}
								onCheckedChange={(on) => {
									if (on) for (const host of hosts) selected.add(host.name);
									else selected.clear();
								}}
							/>
						</Table.Head>
						<Table.Head>Host</Table.Head>
						<Table.Head>Group</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head actions>Actions</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each hosts as host (host.name)}
						<ContextMenu.Root>
							<ContextMenu.Trigger>
								{#snippet child({ props })}
									<Table.Row {...props} selected={selected.has(host.name)}>
										<Table.Cell>
											<Checkbox
												aria-label={`Select ${host.name}`}
												checked={selected.has(host.name)}
												onCheckedChange={(on) =>
													on ? selected.add(host.name) : selected.delete(host.name)}
											/>
										</Table.Cell>
										<Table.Cell>
											<span class="cell">
												<span class={['name', host.archived && 'archived']}>{host.name}</span>
												{#if host.pinned}<span class="meta">Pinned</span>{/if}
												{#if host.archived}<Badge>Archived</Badge>{/if}
											</span>
										</Table.Cell>
										<Table.Cell>{host.group}</Table.Cell>
										<Table.Cell>{host.status}</Table.Cell>
										<Table.Cell actions>{@render hostButton(host)}</Table.Cell>
									</Table.Row>
								{/snippet}
							</ContextMenu.Trigger>
							<ContextMenu.Content aria-label={`Actions for ${host.name}`}>
								{@render hostItems(host)}
							</ContextMenu.Content>
						</ContextMenu.Root>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Disabled area" align="start">
		<ContextMenu.Root>
			<ContextMenu.Trigger disabled class="host-area">
				<span class="name">web-03</span>
				<span class="meta">Locked. Right-click shows the browser's menu.</span>
			</ContextMenu.Trigger>
			<ContextMenu.Content aria-label="Actions for web-03">
				<ContextMenu.Item>Restart</ContextMenu.Item>
			</ContextMenu.Content>
		</ContextMenu.Root>
	</Example>

	<Example title="File list" align="start">
		<ul class="file-list" bind:this={fileList} tabindex="-1" aria-label="Files">
			{#each files as file (file.name)}
				<ContextMenu.Root finalFocus={afterDelete}>
					<ContextMenu.Trigger>
						{#snippet child({ props })}
							<li {...props}>
								<span class="cell">
									<span class="name">{file.name}</span>
									{#if file.starred}<span class="meta">Starred</span>{/if}
								</span>
								<span class="meta">{file.folder}, {sharing[file.sharing]}</span>
								{@render fileButton(file)}
							</li>
						{/snippet}
					</ContextMenu.Trigger>
					<ContextMenu.Content aria-label={`Actions for ${file.name}`}>
						{@render fileItems(file)}
					</ContextMenu.Content>
				</ContextMenu.Root>
			{:else}
				<li class="meta">No files left. Reload the page to get them back.</li>
			{/each}
		</ul>
		<p class="hint">
			Nothing on the page shows that a context menu is there, so each row's button opens the same
			actions.
		</p>
	</Example>

	<Example title="List rows" align="start">
		<ListRowList label="Hosts" class="host-list">
			{#each hosts as host (host.name)}
				<ContextMenu.Root>
					<ContextMenu.Trigger>
						{#snippet child({ props })}
							<ListRow
								{...props}
								title={host.name}
								description={host.group}
								selected={currentHost === host.name}
								onSelect={() => (currentHost = host.name)}
							>
								{#snippet actions()}{@render hostButton(host, `More for ${host.name}`)}{/snippet}
							</ListRow>
						{/snippet}
					</ContextMenu.Trigger>
					<ContextMenu.Content aria-label={`Actions for ${host.name}`}>
						{@render hostItems(host)}
					</ContextMenu.Content>
				</ContextMenu.Root>
			{/each}
		</ListRowList>
	</Example>

	<Example title="In a dialog">
		<Dialog.Root bind:open={detailsOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Open host details</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>Host details</Dialog.Title>
				<ContextMenu.Root>
					<ContextMenu.Trigger class="host-area">
						<span class="name">{hosts[0].name}</span>
						<span class="meta">{hosts[0].group}, {hosts[0].status}</span>
						{@render hostButton(hosts[0])}
					</ContextMenu.Trigger>
					<ContextMenu.Content aria-label="Actions for web-01">
						{@render hostItems(hosts[0])}
					</ContextMenu.Content>
				</ContextMenu.Root>
				<div class="actions">
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Done</Button>
						{/snippet}
					</Dialog.Close>
				</div>
			</Dialog.Content>
		</Dialog.Root>
	</Example>
</ComponentPage>

<style>
	.hint {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.table-frame {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		inline-size: 100%;
		max-inline-size: calc(var(--palta-space-12) * 12);
	}

	.cell {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.name {
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.name.archived {
		color: var(--palta-color-content-tertiary);
	}

	.meta {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	:global(.host-list) {
		inline-size: 100%;
		max-inline-size: calc(var(--palta-space-12) * 8);
	}

	.file-list {
		display: grid;
		inline-size: 100%;
		max-inline-size: calc(var(--palta-space-12) * 8);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/*
	 * Each row pads its content so the edge of its open menu clears it; the negative margin keeps
	 * the text in line with the content around the list.
	 */
	.file-list li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) max-content max-content;
		align-items: center;
		gap: var(--palta-space-4);
		min-block-size: var(--palta-row-h);
		margin-inline: calc(-1 * var(--palta-space-3));
		padding-inline: var(--palta-space-3);
	}

	.transcript,
	.transcript > :global([data-context-menu-area]) {
		display: grid;
		gap: var(--palta-space-2);
		inline-size: 100%;
	}

	/* The corners nest around the reply field's. */
	.transcript > :global([data-context-menu-area]) {
		box-sizing: border-box;
		inline-size: calc(100% + 2 * var(--palta-space-2));
		margin-inline: calc(-1 * var(--palta-space-2));
		padding: var(--palta-space-2);
		border-radius: calc(var(--palta-radius-md) + var(--palta-space-2));
	}

	.notes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: var(--palta-space-4);
	}

	.notes > :global(.palta-message),
	:global(.host-area) {
		padding: calc((var(--palta-row-h) - var(--palta-leading-body)) / 2) var(--palta-space-3);
	}

	.reply {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.reply > :global(.palta-input) {
		flex: 1 1 auto;
	}

	:global(.host-area) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2) var(--palta-space-4);
		margin-inline: calc(-1 * var(--palta-space-3));
	}

	:global(.host-area) > :global(.palta-button) {
		margin-inline-start: auto;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}
</style>
