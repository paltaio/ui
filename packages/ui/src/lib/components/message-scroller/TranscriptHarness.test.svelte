<!--
A 400px transcript between two fields, holding rows of the five transcript components: messages,
tool calls, reasoning, markers and questions. `rows` gives the kinds of the rows rendered with it,
by default 40 of all five kinds. Each row carries `data-message` with its number, the first 1; a
part inside a message carries `data-part` with its own number. Every question asks one single
choice with an Other field, and with `answers` the questions rendered with the transcript are
answered. `panel` sets that duration token around the transcript, and `reducedMotion` sets
`data-rm` inside it. `transcript` keys Root, so a new value mounts a new
instance with the same rows; `viewport` set to false unmounts the Viewport alone.
-->
<script lang="ts">
	import { flushSync } from 'svelte';
	import Marker from '../marker/Marker.svelte';
	import * as Message from '../message/index.js';
	import Question from '../question/Question.svelte';
	import type { QuestionAnswers, QuestionItem, QuestionStatus } from '../question/types.js';
	import * as Reasoning from '../reasoning/index.js';
	import * as ToolCall from '../tool-call/index.js';
	import * as MessageScroller from './index.js';

	type Kind = 'message' | 'tool' | 'reasoning' | 'marker' | 'question';
	type PartKind = 'tool' | 'reasoning' | 'question';

	interface Item {
		id: number;
		kind: Kind;
		/** The parts inside a message. */
		parts: Item[];
		status: QuestionStatus;
		answers?: QuestionAnswers;
	}

	const kinds: Kind[] = ['message', 'tool', 'reasoning', 'marker', 'question'];

	let {
		motion,
		rows = Array.from({ length: 40 }, (_, i) => kinds[i % kinds.length]),
		panel,
		answers,
		reducedMotion = false,
		transcript = 'a',
		viewport = true
	}: {
		motion?: boolean;
		rows?: Kind[];
		/** Sets `--palta-duration-panel` around the transcript. */
		panel?: string;
		answers?: QuestionAnswers;
		reducedMotion?: boolean;
		/** The transcript shown: a new value mounts a new Root. */
		transcript?: string;
		/** Renders the Viewport, with the rows in it. */
		viewport?: boolean;
	} = $props();

	const ask: QuestionItem[] = [
		{
			id: 'pick',
			prompt: 'Which log should I read?',
			kind: 'single',
			options: [{ label: 'a.log' }, { label: 'b.log' }],
			other: true
		}
	];

	let next = 1;
	const make = (kind: Kind): Item => ({ id: next++, kind, parts: [], status: 'pending' });

	// The first render takes the initial rows; later changes go through the functions below.
	// svelte-ignore state_referenced_locally
	const items: Item[] = $state(
		rows.map((kind) => {
			const item = make(kind);
			if (answers) Object.assign(item, { status: 'answered', answers });
			return item;
		})
	);

	const find = (id: number): Item | undefined => {
		for (const item of items) {
			if (item.id === id) return item;
			const part = item.parts.find((p) => p.id === id);
			if (part) return part;
		}
	};

	/**
	 * Adds a row of `kind` at the end, a message with `parts` inside it, in one update that is
	 * applied before this returns. Returns the row's number.
	 */
	export function add(kind: Kind, parts: PartKind[] = []) {
		const item = make(kind);
		item.parts = parts.map(make);
		items.push(item);
		flushSync();
		return item.id;
	}

	/** Adds a part at the end of message `id`, applied before this returns. Returns its number. */
	export function addPart(id: number, kind: PartKind) {
		const part = make(kind);
		find(id)?.parts.push(part);
		flushSync();
		return part.id;
	}

	/** Sets the status and answers of question `id`, applied before this returns. */
	export function setStatus(id: number, status: QuestionStatus, answers?: QuestionAnswers) {
		const item = find(id);
		if (!item) return;
		item.status = status;
		item.answers = answers;
		flushSync();
	}

	let root: ReturnType<typeof MessageScroller.Root> | undefined = $state();

	/** Puts the view at the end through Root. */
	export function scrollToEnd() {
		root?.scrollToEnd();
	}
</script>

{#snippet question(item: Item, attributes: Record<string, number>)}
	<Question questions={ask} status={item.status} answers={item.answers} {...attributes} />
{/snippet}

{#snippet tool(attributes: Record<string, number>)}
	<ToolCall.Root status="done" {...attributes}>
		<ToolCall.Trigger name="read_file">a.log</ToolCall.Trigger>
		<ToolCall.Content>
			<ToolCall.Input code={'{ "path": "a.log" }'} />
		</ToolCall.Content>
	</ToolCall.Root>
{/snippet}

{#snippet reasoning(attributes: Record<string, number>)}
	<Reasoning.Root duration={2000} {...attributes}>
		<Reasoning.Trigger />
		<Reasoning.Content><p>The link log comes first.</p></Reasoning.Content>
	</Reasoning.Root>
{/snippet}

<input aria-label="Start" />

<div style:inline-size="480px" style:--palta-duration-panel={panel}>
	<div data-rm={reducedMotion ? '' : undefined}>
		{#key transcript}
			<MessageScroller.Root
				bind:this={root}
				label="Transcript"
				{motion}
				data-testid="root"
				style="block-size: 400px"
			>
				{#if viewport}
					<MessageScroller.Viewport>
						{#each items as item (item.id)}
							{#if item.kind === 'message'}
								<Message.Root label="Message {item.id}" data-message={item.id}>
									<Message.Body>
										<p>Message {item.id}</p>
										{#each item.parts as part (part.id)}
											{#if part.kind === 'tool'}
												{@render tool({ 'data-part': part.id })}
											{:else if part.kind === 'reasoning'}
												{@render reasoning({ 'data-part': part.id })}
											{:else}
												{@render question(part, { 'data-part': part.id })}
											{/if}
										{/each}
									</Message.Body>
								</Message.Root>
							{:else if item.kind === 'tool'}
								{@render tool({ 'data-message': item.id })}
							{:else if item.kind === 'reasoning'}
								{@render reasoning({ 'data-message': item.id })}
							{:else if item.kind === 'marker'}
								<Marker data-message={item.id}>Session resumed</Marker>
							{:else}
								{@render question(item, { 'data-message': item.id })}
							{/if}
						{/each}
					</MessageScroller.Viewport>
				{/if}
				<MessageScroller.Jump />
			</MessageScroller.Root>
		{/key}
	</div>
</div>

<input aria-label="End" />
