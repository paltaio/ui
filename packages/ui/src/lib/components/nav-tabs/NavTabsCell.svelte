<!--
@component
A cell of a `NavTabs` bar: a link, or a button that opens a sheet, with its icon over its label. The
count or the dot sits over the icon, or after the label without one.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import CountAnchor from '../count-badge/CountAnchor.svelte';
	import CountBadge from '../count-badge/CountBadge.svelte';
	import CountDot from '../count-badge/CountDot.svelte';
	import Icon from '../icon/Icon.svelte';
	import { markKind, markWords } from '../tabs/TabMark.svelte';
	import type { NavTabsBarItem } from './types.js';
	import '../../overlay/plain-button.css';
	import '../tabs/tab.css';
	import './nav-tabs.css';

	interface Props {
		item: NavTabsBarItem;
		current: boolean;
	}

	let { item, current }: Props = $props();

	const config = getConfig();
	const kind = $derived(markKind(item.count, item.dot ?? false, false));

	/** Safari does not focus a button on a click, and a dialog returns focus to what had it. */
	function press(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		event.currentTarget.focus({ preventScroll: true });
		item.onSelect?.();
	}
</script>

{#snippet mark()}
	{#if kind === 'count'}
		<CountBadge count={item.count ?? 0} max={item.max} tone={item.tone} />
	{:else if kind === 'dot'}
		<CountDot tone={item.tone} />
	{/if}
{/snippet}

{#snippet content()}
	{#if item.icon}
		<CountAnchor {mark}><Icon icon={item.icon} /></CountAnchor>
	{/if}
	<span class="palta-nav-tabs-cell-text">
		<span class="palta-nav-tabs-label" data-slot="nav-tabs-label">{item.label}</span
		>{#if !item.icon}{@render mark()}{/if}
	</span>
	{#if kind}
		<span class="palta-tab-hidden" data-slot="nav-tabs-mark-text"
			>, {markWords(item.count, item.markLabel, config)}</span
		>
	{/if}
{/snippet}

{#if item.href !== undefined}
	<a
		class="palta-nav-tabs-cell"
		data-slot="nav-tabs-link"
		href={item.href}
		aria-current={current ? 'page' : undefined}
	>
		{@render content()}
	</a>
{:else}
	<button
		type="button"
		class="palta-plain-button palta-nav-tabs-cell"
		data-slot="nav-tabs-button"
		aria-haspopup="dialog"
		aria-expanded={item.open ? 'true' : 'false'}
		onclick={press}
	>
		{@render content()}
	</button>
{/if}
