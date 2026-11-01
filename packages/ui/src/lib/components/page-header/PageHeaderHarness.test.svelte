<!--
A page header in a box `width` pixels wide, with the parts named in `parts`: a `Breadcrumb` in
`context` (two items, the parent's label long with `longParent`), a 28px box in
`start`, a status badge in `status`, in `actions` a box for each width in `actionWidths` or, with
`buttons`, a button group and a button, and in `description` a line of text or, with `lineage`, a
three-item lineage `Breadcrumb`. `end` goes to the context trail. The same badge and buttons follow
the box, outside the header, at their own widths.
-->
<script lang="ts" module>
	export type Part = 'context' | 'start' | 'status' | 'actions' | 'description';

	export const longTitle =
		'Move the nightly release pipelines off the shared build runners and onto the dedicated pool in eu-west before the freeze';
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import { iconGit, iconMore } from '../../icons/index.js';
	import type { Direction } from '../../config/context.js';
	import Breadcrumb from '../breadcrumb/Breadcrumb.svelte';
	import type { BreadcrumbEnd, BreadcrumbItem } from '../breadcrumb/types.js';
	import Button from '../button/Button.svelte';
	import ButtonGroup from '../button-group/ButtonGroup.svelte';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import PageHeader from './PageHeader.svelte';
	import type { PageHeaderVariant } from './types.js';

	let {
		dir = 'ltr',
		width = 600,
		title = 'Servers',
		heading,
		variant,
		parts = [],
		longParent = false,
		end,
		actionWidths = [64],
		buttons = false,
		lineage = false
	}: {
		dir?: Direction;
		width?: number;
		title?: string;
		heading?: 1 | 2 | 3 | 4 | 5 | 6;
		variant?: PageHeaderVariant;
		parts?: Part[];
		longParent?: boolean;
		end?: BreadcrumbEnd;
		actionWidths?: number[];
		buttons?: boolean;
		lineage?: boolean;
	} = $props();

	const has = (part: Part) => parts.includes(part);

	const long = (word: string) => `${word} with a label longer than any crumb has room for`;
	const shortTrail: BreadcrumbItem[] = [
		{ id: 'admin', label: 'Admin', href: '#admin' },
		{ id: 'servers', label: 'Servers' }
	];
	const longParentTrail: BreadcrumbItem[] = [
		{ id: 'admin', label: long('Admin'), href: '#admin' },
		{ id: 'servers', label: 'Servers' }
	];
	const lineageItems: BreadcrumbItem[] = [
		{ id: 'planner', label: 'Planner', href: '#planner' },
		{ id: 'researcher', label: 'Researcher', href: '#researcher' },
		{ id: 'writer', label: 'Test writer' }
	];
</script>

{#snippet trail()}<Breadcrumb items={longParent ? longParentTrail : shortTrail} {end} />{/snippet}
{#snippet startBox()}
	<span data-testid="start" style="display: block; inline-size: 28px; block-size: 28px"></span>
{/snippet}
{#snippet statusBadge()}
	<StatusBadge status="info" data-testid="badge">Running</StatusBadge>
{/snippet}
{#snippet actionBoxes()}
	{#each actionWidths as size, index (index)}
		<span
			data-testid="action"
			style="display: block; block-size: 28px"
			style:inline-size={`${size}px`}
		></span>
	{/each}
{/snippet}
{#snippet sessionButtons()}
	<ButtonGroup size="sm" aria-label="Session">
		<Button icon={iconGit}>Fork</Button>
		<Button icon={iconMore} aria-label="More actions" />
	</ButtonGroup>
	<Button size="sm">Stop</Button>
{/snippet}
{#snippet lineageTrail()}<Breadcrumb label="Lineage" items={lineageItems} />{/snippet}

<Config {dir}>
	<div {dir} style:inline-size={`${width}px`}>
		<PageHeader
			{title}
			{heading}
			{variant}
			context={has('context') ? trail : undefined}
			start={has('start') ? startBox : undefined}
			status={has('status') ? statusBadge : undefined}
			actions={has('actions') ? (buttons ? sessionButtons : actionBoxes) : undefined}
			description={has('description')
				? lineage
					? lineageTrail
					: 'Machines that run sessions for this workspace.'
				: undefined}
		/>
	</div>
	<div {dir} style="inline-size: max-content">
		<StatusBadge status="info" data-testid="reference-badge">Running</StatusBadge>
	</div>
	{#if buttons}
		<div {dir} data-testid="reference-actions" style="display: flex; inline-size: max-content">
			{@render sessionButtons()}
		</div>
	{/if}
</Config>
