<!--
A message in a column narrower than the test viewport, on the base surface, after a field.
`author` or `time` set to null leaves that part out; `actions` false leaves out the actions row.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconEdit, iconEntry, iconRefresh } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import CodeBlock from '../code-block/CodeBlock.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import * as Message from './index.js';
	import type { MessageAlign, MessageReveal, MessageVariant } from './types.js';

	let {
		theme,
		locale,
		dir = 'ltr',
		align,
		variant,
		streaming,
		label,
		author = 'Assistant',
		time = Date.UTC(2026, 9, 16, 14, 5),
		format,
		body = 'paragraph',
		actions = true,
		reveal,
		wrapActions = false,
		linkAction = false,
		plainAction = false,
		nested = false,
		bubbleMax,
		outsideTime = false,
		outsideActions = false
	}: {
		theme?: string;
		locale?: string;
		dir?: Direction;
		align?: MessageAlign;
		variant?: MessageVariant;
		streaming?: boolean;
		label?: string;
		author?: string | null;
		time?: Date | number | null;
		format?: Intl.DateTimeFormatOptions;
		body?: 'word' | 'paragraph' | 'link' | 'code' | 'textarea';
		actions?: boolean;
		reveal?: MessageReveal;
		/** Puts the actions row inside a `<div>` in the message. */
		wrapActions?: boolean;
		/** Ends the actions row with a link. */
		linkAction?: boolean;
		/** Ends the actions row with an unstyled link. */
		plainAction?: boolean;
		/** Ends the body with a second message that has a hover actions row. */
		nested?: boolean;
		/** Sets `--palta-message-bubble-max` on the column around the message. */
		bubbleMax?: string;
		/** Adds a time outside any message, after it. */
		outsideTime?: boolean;
		/** Adds a hover actions row outside any message, after it. */
		outsideActions?: boolean;
	} = $props();

	let ref: HTMLElement | null = $state(null);
</script>

{#snippet row()}
	<Message.Actions {reveal}>
		<Button size="sm" variant="ghost" icon={iconEdit} aria-label="Edit" />
		<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Retry" />
		{#if linkAction}
			<Button size="sm" variant="ghost" icon={iconEntry} href="#log" aria-label="Open log" />
		{/if}
		{#if plainAction}<a href="#details">Details</a>{/if}
	</Message.Actions>
{/snippet}

<input aria-label="Start" />

<Config {locale} {dir}>
	<div
		{dir}
		data-theme={theme}
		style:--palta-message-bubble-max={bubbleMax}
		style="inline-size: 360px; padding: 16px; background-color: var(--palta-color-surface-base)"
	>
		<Message.Root
			bind:ref
			{align}
			{variant}
			{streaming}
			{label}
			class="extra"
			data-testid="root"
			data-message="m1"
		>
			{#if author !== null || time !== null}
				<Message.Header>
					{#if author !== null}<Message.Author>{author}</Message.Author>{/if}
					{#if time !== null}<Message.Time value={time} {format} />{/if}
				</Message.Header>
			{/if}
			<Message.Body>
				{#if body === 'word'}
					<p>Thanks</p>
				{:else if body === 'textarea'}
					<Textarea aria-label="Edit message" value="Can you look at the failing build?" />
				{:else if body === 'code'}
					<CodeBlock
						language="sh"
						code="vite build --mode production --outDir dist/client --emptyOutDir --sourcemap hidden --logLevel info"
					/>
				{:else}
					<p>
						The build failed in the type check: the route file imports a module that the last
						refactor renamed, so the checker cannot resolve it. Rename the import, run the check
						again, and the
						{#if body === 'link'}<a href="#log">build log</a>{:else}build log{/if}
						should show the bundle step next.
					</p>
				{/if}
				{#if nested}
					<Message.Root label="Quoted message">
						<Message.Body><p>Rename the import first.</p></Message.Body>
						<Message.Actions reveal="hover" data-testid="inner-actions">
							<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Reply" />
						</Message.Actions>
					</Message.Root>
				{/if}
			</Message.Body>
			{#if actions && wrapActions}
				<div>{@render row()}</div>
			{:else if actions}
				{@render row()}
			{/if}
		</Message.Root>
		{#if outsideTime && time !== null}
			<Message.Time value={time} {format} id="resumed" data-testid="outside" />
		{/if}
		{#if outsideActions}
			<Message.Actions reveal="hover" data-testid="outside-actions">
				<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Reload" />
			</Message.Actions>
		{/if}
	</div>
</Config>

<p data-testid="ref">{ref?.tagName ?? ''}</p>
