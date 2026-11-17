<!--
A Start field, then a page header in a box `width` pixels wide, with the parts named in `parts`:
a `Breadcrumb` in `context` (two items, the parent's label long with `longParent`), a 28px box in
`start`, a status badge in `status`, in `help` a `HoverCard` whose trigger is a ghost icon
`Button` named "Help" and whose card holds a sentence, in `caption` an 8-character ID and a
`CopyButton`, a three-item `NavTabs` in `tabs`, in `actions` a box `actionHeight` tall for each
width in `actionWidths` or, with `buttons`, a button group and a button, and in `description`
`descriptionLines` lines of text or, with `lineage`, a three-item lineage `Breadcrumb`. `summary`
renders nothing (`empty`), a badge and a short sentence, a 300-character sentence, or a sentence
that starts with a link. `end` goes to the context trail. The same badge and buttons follow the
box, outside the header, at their own widths.
-->
<script lang="ts" module>
	export type Part =
		| 'context'
		| 'start'
		| 'status'
		| 'help'
		| 'caption'
		| 'actions'
		| 'tabs'
		| 'description';

	type Summary = 'empty' | 'short' | 'long' | 'link';

	const longSummary =
		'Serves sessions for the build and release pipelines of every project in this workspace, ' +
		'with the nightly export, the weekly archives and the cleanup of finished runs scheduled on ' +
		'it, and two more pools waiting for it to free capacity before the next freeze on Friday, ' +
		'when the old runners go offline.';

	export const longTitle =
		'Move the nightly release pipelines off the shared build runners and onto the dedicated pool in eu-west before the freeze';
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import { iconGit, iconMore, iconQuestion } from '../../icons/index.js';
	import type { Direction } from '../../config/context.js';
	import Breadcrumb from '../breadcrumb/Breadcrumb.svelte';
	import type { BreadcrumbEnd, BreadcrumbItem } from '../breadcrumb/types.js';
	import Button from '../button/Button.svelte';
	import ButtonGroup from '../button-group/ButtonGroup.svelte';
	import CopyButton from '../copy-button/CopyButton.svelte';
	import * as HoverCard from '../hover-card/index.js';
	import NavTabs from '../nav-tabs/NavTabs.svelte';
	import Prose from '../prose/Prose.svelte';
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
		actionHeight = 28,
		buttons = false,
		lineage = false,
		descriptionLines = 1,
		summary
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
		actionHeight?: number;
		buttons?: boolean;
		lineage?: boolean;
		descriptionLines?: number;
		summary?: Summary;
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
	const tabItems = [
		{ href: '#overview', label: 'Overview' },
		{ href: '#sessions', label: 'Sessions' },
		{ href: '#logs', label: 'Logs' }
	];
	const descriptionText = [
		'Machines that run sessions for this workspace.',
		'Each one reports its load every minute.',
		'Paused servers take no new sessions.'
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
			style="display: block"
			style:inline-size={`${size}px`}
			style:block-size={`${actionHeight}px`}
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
{#snippet lines()}
	{#each { length: descriptionLines }, index (index)}
		{#if index > 0}<br />{/if}{descriptionText[index % descriptionText.length]}
	{/each}
{/snippet}
{#snippet helpButton()}
	<HoverCard.Root>
		<HoverCard.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="sm" icon={iconQuestion} aria-label="Help" />
			{/snippet}
		</HoverCard.Trigger>
		<HoverCard.Content aria-label="Servers">
			<Prose size="small">
				<p>Servers run the sessions of this workspace. Pause one to stop new sessions on it.</p>
			</Prose>
		</HoverCard.Content>
	</HoverCard.Root>
{/snippet}
{#snippet captionId()}
	7f3c9a12<CopyButton value="7f3c9a12e4b84d1f" label="Copy server ID" />
{/snippet}
{#snippet tabRow()}<NavTabs label="Server" items={tabItems} current="#overview" />{/snippet}
{#snippet emptySummary()}{/snippet}
{#snippet shortSummary()}
	<StatusBadge status="success" variant="ghost">Online</StatusBadge> for 12 days, 4 sessions running.
{/snippet}
{#snippet longSummaryText()}{longSummary}{/snippet}
{#snippet linkSummary()}<a href="#sessions">4 sessions</a> running on this server.{/snippet}

<input aria-label="Start" />

<Config {dir}>
	<div {dir} style:inline-size={`${width}px`}>
		<PageHeader
			{title}
			{heading}
			{variant}
			context={has('context') ? trail : undefined}
			start={has('start') ? startBox : undefined}
			status={has('status') ? statusBadge : undefined}
			help={has('help') ? helpButton : undefined}
			caption={has('caption') ? captionId : undefined}
			actions={has('actions') ? (buttons ? sessionButtons : actionBoxes) : undefined}
			summary={summary &&
				{ empty: emptySummary, short: shortSummary, long: longSummaryText, link: linkSummary }[
					summary
				]}
			tabs={has('tabs') ? tabRow : undefined}
			description={has('description')
				? lineage
					? lineageTrail
					: descriptionLines > 1
						? lines
						: descriptionText[0]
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
