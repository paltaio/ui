<script lang="ts">
	import { tick } from 'svelte';
	import { Button, Dialog, DropdownMenu, EditableText, Icon, ScrollArea, SortableList } from '#lib';
	import type { SortableListMove } from '#lib';
	import {
		iconCheck,
		iconChevup,
		iconDelete,
		iconDown,
		iconEdit,
		iconMore,
		iconUndo
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import {
		columns as initialColumns,
		messages,
		release as initialRelease,
		rules,
		sections,
		steps as initialSteps,
		type Message
	} from './data.js';

	/** The first words of a message, to name its row. */
	const short = (text: string) => {
		const words = text.trim().split(/\s+/);
		return words.length > 6 ? `${words.slice(0, 6).join(' ')}...` : text.trim();
	};

	// Message queue: rows are edited in place, removed, and moved from the row menu.
	const copy = () => messages.map((message) => ({ ...message }));
	let queue: Message[] = $state(copy());
	let queueRef: HTMLUListElement | null = $state(null);
	let restoreRef: HTMLButtonElement | null = $state(null);
	let editing: number | null = $state(null);
	let before = '';

	/** Starts or stops editing a message. A message left blank gets its text back. */
	function setEditing(message: Message, on: boolean) {
		const current = queue.find((item) => item.id === editing);
		if (current && !current.text.trim()) current.text = before;
		if (on) before = message.text;
		editing = on ? message.id : editing === message.id ? null : editing;
	}

	async function remove(index: number) {
		const [removed] = queue.splice(index, 1);
		if (editing === removed.id) editing = null;
		await tick();
		const handles = queueRef?.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]');
		const next = handles?.[Math.min(index, handles.length - 1)] ?? restoreRef;
		next?.focus();
	}

	// Sidebar sections: Move up and Move down buttons beside each row, and the last change below.
	let order = $state.raw(sections);
	let change = $state('');

	function report(next: typeof sections, { from, to }: SortableListMove) {
		change = `${next[to].label} moved from position ${from + 1} to ${to + 1}.`;
	}

	let steps = $state.raw(initialSteps);
	let release = $state.raw(initialRelease);
	let columns = $state.raw(initialColumns);
</script>

<ComponentPage name="SortableList" doc="sortable-list" imports={['DropdownMenu', 'SortableList']}>
	<Example title="Message queue" align="start">
		<div class="column">
			<p class="count" id="queue-label">
				{queue.length === 1 ? '1 message queued' : `${queue.length} messages queued`}
			</p>
			{#if queue.length > 0}
				<SortableList.Root
					bind:items={queue}
					bind:ref={queueRef}
					key={(message) => String(message.id)}
					aria-labelledby="queue-label"
					class="queue"
				>
					{#snippet item(message, { index, move })}
						<SortableList.Handle label={short(message.text)} disabled={editing === message.id} />
						<EditableText.Root
							bind:value={message.text}
							bind:editing={() => editing === message.id, (on) => setEditing(message, on)}
						>
							<EditableText.Field multiline maxRows={6} label="Message text" class="text" />
							<EditableText.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										size="sm"
										variant="ghost"
										icon={editing === message.id ? iconCheck : iconEdit}
										aria-label={editing === message.id
											? 'Done editing'
											: `Edit "${short(message.text)}"`}
									/>
								{/snippet}
							</EditableText.Trigger>
						</EditableText.Root>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										size="sm"
										variant="ghost"
										icon={iconMore}
										aria-label={`Actions for "${short(message.text)}"`}
									/>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content align="end">
								<DropdownMenu.Item
									icon={iconChevup}
									disabled={index === 0}
									onSelect={() => move(0)}
								>
									Move to top
								</DropdownMenu.Item>
								<DropdownMenu.Item
									icon={iconDown}
									disabled={index === queue.length - 1}
									onSelect={() => move(queue.length - 1)}
								>
									Move to bottom
								</DropdownMenu.Item>
								<DropdownMenu.Separator />
								<DropdownMenu.Item
									icon={iconDelete}
									variant="danger"
									onSelect={() => remove(index)}
								>
									Remove
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					{/snippet}
				</SortableList.Root>
			{:else}
				<div class="empty">
					<p>The queue is empty.</p>
					<Button size="sm" icon={iconUndo} bind:ref={restoreRef} onclick={() => (queue = copy())}>
						Restore messages
					</Button>
				</div>
			{/if}
		</div>
	</Example>

	<Example title="Settings order">
		<div class="column narrow">
			<p class="count" id="sections-label">Sidebar sections</p>
			<SortableList.Root
				bind:items={order}
				key={(section) => section.id}
				onReorder={report}
				aria-labelledby="sections-label"
			>
				{#snippet item(section, { index, move })}
					<SortableList.Handle label={section.label} />
					<Icon icon={section.icon} />
					<span class="label">{section.label}</span>
					<Button
						size="sm"
						variant="ghost"
						icon={iconChevup}
						aria-label={`Move ${section.label} up`}
						disabled={index === 0}
						onclick={() => move(index - 1)}
					/>
					<Button
						size="sm"
						variant="ghost"
						icon={iconDown}
						aria-label={`Move ${section.label} down`}
						disabled={index === order.length - 1}
						onclick={() => move(index + 1)}
					/>
				{/snippet}
			</SortableList.Root>
			<p class="change">{change}</p>
		</div>
	</Example>

	<Example title="In a scroll container">
		<div class="column narrow">
			<ScrollArea class="steps" label="Migration steps" fade>
				<SortableList.Root bind:items={steps} key={(step) => step.id} label="Migration steps">
					{#snippet item(step, { index })}
						<SortableList.Handle label={step.label} />
						<span class="number">{index + 1}</span>
						<span class="label">{step.label}</span>
					{/snippet}
				</SortableList.Root>
			</ScrollArea>
		</div>
	</Example>

	<Example title="Spaced rows">
		<div class="column narrow">
			<SortableList.Root
				bind:items={release}
				key={(step) => step}
				label="Release steps"
				class="spaced"
			>
				{#snippet item(step, { index })}
					<SortableList.Handle label={step} />
					<span class="number">{index + 1}</span>
					<span class="label">{step}</span>
				{/snippet}
			</SortableList.Root>
		</div>
	</Example>

	<Example title="In a dialog">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Arrange columns</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<div class="heading">
					<Dialog.Title>Table columns</Dialog.Title>
					<Dialog.Description>The table shows its columns in this order.</Dialog.Description>
				</div>
				<SortableList.Root bind:items={columns} key={(column) => column} label="Columns">
					{#snippet item(column)}
						<SortableList.Handle label={column} />
						<span class="label">{column}</span>
					{/snippet}
				</SortableList.Root>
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

	<Example title="Disabled">
		<div class="column narrow">
			<p class="count" id="rules-label">Firewall rules, set by the group owner</p>
			<SortableList.Root items={rules} key={(rule) => rule} aria-labelledby="rules-label" disabled>
				{#snippet item(rule, { index })}
					<SortableList.Handle label={rule} />
					<span class="number">{index + 1}</span>
					<span class="label">{rule}</span>
				{/snippet}
			</SortableList.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.narrow {
		max-inline-size: 24rem;
	}

	p {
		margin: 0;
	}

	.count {
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}

	/*
	 * The handle and buttons line up with the first line of the field and keep their place as it
	 * grows. The field's box adds a medium control less a body line to its line of small text.
	 */
	.column :global(.queue > li) {
		--line-box: calc(
			var(--palta-leading-small) + var(--palta-control-md) - var(--palta-leading-body)
		);

		align-items: flex-start;
	}

	.column :global(.queue > li > :is(.palta-sortable-list-handle, .palta-button)) {
		margin-block-start: calc((var(--line-box) - var(--palta-control-sm)) / 2);
	}

	.column :global(.text) {
		flex: 1;
	}

	.label {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.number {
		min-inline-size: 2ch;
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
		text-align: end;
	}

	.change {
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}

	.column :global(.steps) {
		block-size: 15rem;
	}

	.column :global(.spaced) {
		gap: var(--palta-space-4);
	}

	.heading {
		display: grid;
		gap: var(--palta-space-1);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
	}

	.empty {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
	}
</style>
