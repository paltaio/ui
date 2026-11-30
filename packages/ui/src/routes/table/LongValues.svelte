<!--
A card table in a 720px column whose description column wraps to two lines over a 16rem floor. A
description too long to fit in two lines at that floor gets a button that shows the full text.
-->
<script lang="ts">
	import { Button, Popover, Table } from '#lib';
	import { iconExpand } from '#lib/icons/index.js';
	import { describedHosts, formatSize } from './hosts.js';

	// Two lines of the 16rem (256px) floor at 7px a character, rounded down: 2 * 256 / 7 = 73.
	const limit = 73;
</script>

<div class="box">
	<Table.Root aria-label="Host descriptions">
		<Table.Header>
			<Table.Row>
				<Table.Head minWidth="8rem">Host</Table.Head>
				<Table.Head minWidth="16rem">Description</Table.Head>
				<Table.Head type="time">Last seen</Table.Head>
				<Table.Head type="number">Disk used</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each describedHosts as host (host.name)}
				{const long = host.description.length > limit}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell lines={2} class={long ? 'long' : undefined}>
						<span class="text">{host.description}</span>
						{#if long}
							<Popover.Root>
								<Popover.Trigger>
									{#snippet child({ props })}
										<Button
											{...props}
											class="more"
											size="sm"
											variant="ghost"
											icon={iconExpand}
											aria-label={`Full description of ${host.name}`}
										/>
									{/snippet}
								</Popover.Trigger>
								<Popover.Content class="full-text">
									<Popover.Title>{host.name}</Popover.Title>
									<p>{host.description}</p>
								</Popover.Content>
							</Popover.Root>
						{/if}
					</Table.Cell>
					<Table.Cell type="time">{host.seen}</Table.Cell>
					<Table.Cell type="number">{formatSize(host.used, 1)}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.box {
		inline-size: min(100%, 720px);
	}

	/*
	 * In a long value's cell the line box is a flex line: the text, clamped to two lines, then the
	 * button after it in the cell's flow. The line box does not clip, so the button's focus ring
	 * shows whole; the text clamps itself.
	 */
	.box :global(.long .palta-table-cell-lines) {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		max-block-size: none;
		overflow: visible;
	}

	.text {
		min-inline-size: 0;
		max-block-size: 2lh;
		overflow: hidden;
	}

	@supports (-webkit-line-clamp: 2) {
		.text {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
	}

	.box :global(.more) {
		flex: none;
	}

	/* Below 368px of viewport, the panel keeps 16px from each edge. */
	:global(.full-text) {
		inline-size: calc(100vw - 2 * var(--palta-space-4));
	}

	p {
		margin: 0;
	}
</style>
