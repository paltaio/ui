<!--
@component
One message of a gallery transcript: who wrote it and its markdown blocks. `extra` adds empty
blocks of that many pixels at the end, and `imagesLoaded` gives the image placeholders their size.
With `copy`, a copy button for its text sits at the inline end of its first line.
-->
<script lang="ts">
	import { Button, Collapsible, CopyButton, Icon, Prose } from '#lib';
	import { iconChevron, iconChevup, iconConsole, iconDown } from '#lib/icons/index.js';
	import type { Message } from './transcript.js';

	interface Props {
		message: Message;
		imagesLoaded?: boolean;
		extra?: number[];
		copy?: boolean;
	}

	let { message, imagesLoaded = false, extra = [], copy = false }: Props = $props();

	const copyText = () =>
		message.blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n\n');

	const id = $props.id();
	let allLines = $state(false);
	const shownLines = 6;
</script>

<article class="message" data-message={message.id} data-author={message.author}>
	<header class="author">
		{message.author === 'user' ? 'You' : 'Assistant'}
		{#if copy}<CopyButton value={copyText} class="copy" />{/if}
	</header>
	<Prose size="small" class="body">
		{#each message.blocks as block, index (index)}
			{#if block.type === 'text'}
				<p>{block.text}</p>
			{:else if block.type === 'list'}
				<ul>
					{#each block.items as item (item)}
						<li>{item}</li>
					{/each}
				</ul>
			{:else if block.type === 'code'}
				<pre><code>{block.code}</code></pre>
			{:else if block.type === 'table'}
				<table>
					<thead>
						<tr>
							{#each block.head as cell (cell)}
								<th scope="col">{cell}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each block.rows as row (row[0])}
							<tr>
								{#each row as cell, column (column)}
									<td>{cell}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			{:else if block.type === 'image'}
				<div
					class="shot"
					role="img"
					aria-label={block.label}
					data-loaded={imagesLoaded ? '' : undefined}
				></div>
			{:else if block.type === 'tool'}
				<Collapsible.Root class="tool">
					<Collapsible.Trigger class="tool-trigger">
						<Icon icon={iconChevron} class="tool-chevron" />
						<Icon icon={iconConsole} />
						<span>{block.summary}</span>
					</Collapsible.Trigger>
					<Collapsible.Content>
						<pre><code>{block.output}</code></pre>
					</Collapsible.Content>
				</Collapsible.Root>
			{:else if block.type === 'lines'}
				{const lines = block.code.split('\n')}
				<Button
					size="sm"
					variant="ghost"
					icon={allLines ? iconChevup : iconDown}
					aria-expanded={allLines ? 'true' : 'false'}
					aria-controls="{id}-{index}"
					onclick={() => (allLines = !allLines)}
				>
					Show all lines ({lines.length})
				</Button>
				<pre id="{id}-{index}"><code
						>{allLines ? block.code : lines.slice(0, shownLines).join('\n')}</code
					></pre>
			{/if}
		{/each}
		{#if message.reply}
			{#each message.reply.paragraphs as text, index (index)}
				<p>{text}</p>
			{/each}
		{/if}
	</Prose>
	<div class="extra">
		{#each extra as px, index (index)}
			<div style:block-size="{px}px"></div>
		{/each}
	</div>
</article>

<style>
	.message {
		padding-block: var(--palta-space-3);
		padding-inline: var(--palta-space-4);
	}

	.author {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-block-end: var(--palta-space-1);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		font-weight: var(--palta-weight-medium);
	}

	/* Out to the message's edge, which is the content's inline end. */
	.author > :global(.copy) {
		margin-inline-end: calc(-1 * var(--palta-space-4));
	}

	.message[data-author='user'] :global(.body) {
		inline-size: fit-content;
		max-inline-size: 100%;
		padding-block: var(--palta-space-2);
		padding-inline: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-card);
		box-shadow:
			inset 0 1px 0 var(--palta-color-edge-light),
			0 0 0 1px var(--palta-color-border-subtle);
	}

	/* Its own block formatting context, so a block added here grows the message by its height. */
	.extra {
		display: flow-root;
	}

	.extra > div {
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-card);
	}

	.shot {
		block-size: 0;
		max-inline-size: 22rem;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-card);
		box-shadow: inset 0 0 0 1px var(--palta-color-border-subtle);
	}

	.shot[data-loaded] {
		block-size: 9rem;
	}

	.message :global(.tool) {
		border-radius: var(--palta-radius-md);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.message :global(.tool-trigger) {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		inline-size: 100%;
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-2);
		border-radius: inherit;
		color: var(--palta-color-content-secondary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-caption);
		cursor: pointer;
	}

	.message :global(.tool-trigger > .palta-icon) {
		flex: none;
		inline-size: var(--palta-icon-sm);
		block-size: var(--palta-icon-sm);
		color: var(--palta-color-content-tertiary);
	}

	@media (hover: hover) {
		.message :global(.tool-trigger:hover) {
			background-color: var(--palta-color-state-hover);
		}
	}

	.message :global(.tool-chevron) {
		transition: rotate var(--palta-duration-panel) var(--palta-ease-standard);
	}

	.message :global(.tool-chevron:dir(rtl)) {
		rotate: 180deg;
	}

	.message :global(.tool-trigger[data-state='open'] > .tool-chevron) {
		rotate: 90deg;
	}

	.message :global(.tool .palta-collapsible-inner > pre) {
		margin: 0;
		border-start-start-radius: 0;
		border-start-end-radius: 0;
	}

	/*
	 * Forced colors drop the box shadows that edge these parts and the fill of the extra blocks, so
	 * they take outlines. A shot draws one once it has loaded and has a height.
	 */
	@media (forced-colors: active) {
		.message[data-author='user'] :global(.body),
		.message :global(.tool) {
			outline: 1px solid CanvasText;
		}

		.shot[data-loaded],
		.extra > div {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}

	@media (forced-colors: active) and (hover: hover) {
		.message :global(.tool-trigger:hover:not(:focus-visible)) {
			outline: 1px solid Highlight;
			outline-offset: -1px;
		}
	}
</style>
