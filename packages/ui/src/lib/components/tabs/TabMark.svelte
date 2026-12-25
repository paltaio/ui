<!--
@component
The count or the dot after the label of a tab or a NavTabs link, and the words a screen reader
reads after the label in its place. Renders nothing while it shows neither.
-->
<script lang="ts" module>
	import type { ResolvedConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';

	/** The count a tab shows, rounded down: 1 or more, or none. */
	function shownCount(count: number | undefined) {
		if (count === undefined || !Number.isFinite(count) || count < 1) return undefined;
		return Math.floor(count);
	}

	/** What a tab shows after its label: a count of 1 or more, else a dot on an enabled tab. */
	export function markKind(count: number | undefined, dot: boolean, disabled: boolean) {
		if (shownCount(count) !== undefined) return 'count';
		return dot && !disabled ? 'dot' : null;
	}

	/** Read after the label: `label`, else the count, else the `tabDot` message. */
	export function markWords(
		count: number | undefined,
		label: string | undefined,
		config: ResolvedConfig
	) {
		const shown = shownCount(count);
		return (
			label ?? (shown === undefined ? config.messages.tabDot : formatCount(shown, config.locale))
		);
	}
</script>

<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import CountBadge from '../count-badge/CountBadge.svelte';
	import CountDot from '../count-badge/CountDot.svelte';

	interface Props {
		count?: number;
		max?: number;
		dot?: boolean;
		disabled?: boolean;
		/** Read in place of the number or the `tabDot` message. */
		label?: string;
		/** The start of the `data-slot` of the mark and of its words. */
		prefix: 'tabs' | 'nav-tabs';
	}

	let { count, max = 99, dot = false, disabled = false, label, prefix }: Props = $props();

	const config = getConfig();
	const shown = $derived(shownCount(count));
	const kind = $derived(markKind(count, dot, disabled));
	const words = $derived(markWords(count, label, config));
</script>

{#if kind}
	<span class="palta-tab-mark" data-slot="{prefix}-mark" data-mark={kind} aria-hidden="true"
		>{#if shown === undefined}<CountDot />{:else}<CountBadge count={shown} {max} />{/if}</span
	><span class="palta-tab-hidden" data-slot="{prefix}-mark-text">, {words}</span>
{/if}
