<!--
A page header in a box `width` pixels wide, with the parts named in `parts`: a link in `context`,
a 28px box in `start`, a status badge in `status`, a 200px box in `actions` and a line of text in
`description`. The same badge follows the box, outside the header, at its own width.
-->
<script lang="ts" module>
	export type Part = 'context' | 'start' | 'status' | 'actions' | 'description';

	export const longTitle =
		'Move the nightly release pipelines off the shared build runners and onto the dedicated pool in eu-west before the freeze';
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import PageHeader from './PageHeader.svelte';

	let {
		dir = 'ltr',
		width = 600,
		title = 'Servers',
		heading,
		parts = []
	}: {
		dir?: Direction;
		width?: number;
		title?: string;
		heading?: 1 | 2 | 3 | 4 | 5 | 6;
		parts?: Part[];
	} = $props();

	const has = (part: Part) => parts.includes(part);
</script>

{#snippet contextLink()}<a href="#admin">Admin</a>{/snippet}
{#snippet startBox()}
	<span data-testid="start" style="display: block; inline-size: 28px; block-size: 28px"></span>
{/snippet}
{#snippet statusBadge()}
	<StatusBadge status="info" data-testid="badge">Running</StatusBadge>
{/snippet}
{#snippet actionsBox()}
	<span
		data-testid="actions"
		style="display: block; flex: none; inline-size: 200px; block-size: 28px"
	></span>
{/snippet}

<Config {dir}>
	<div {dir} style:inline-size={`${width}px`}>
		<PageHeader
			{title}
			{heading}
			context={has('context') ? contextLink : undefined}
			start={has('start') ? startBox : undefined}
			status={has('status') ? statusBadge : undefined}
			actions={has('actions') ? actionsBox : undefined}
			description={has('description')
				? 'Machines that run sessions for this workspace.'
				: undefined}
		/>
	</div>
	<div {dir} style="inline-size: max-content">
		<StatusBadge status="info" data-testid="reference-badge">Running</StatusBadge>
	</div>
</Config>
