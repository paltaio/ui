<!-- A Pager in a column, after a heading that can name it. -->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import Pager from './Pager.svelte';
	import type { PagerMode } from './types.js';

	let {
		mode = 'replace',
		hasNext = false,
		hasFirst = false,
		onNext = () => {},
		onFirst,
		loading = false,
		status,
		label,
		labelledby,
		width,
		messages,
		theme
	}: {
		mode?: PagerMode;
		hasNext?: boolean;
		hasFirst?: boolean;
		onNext?: () => void;
		onFirst?: () => void;
		loading?: boolean;
		status?: string;
		/** The group's `aria-label`. */
		label?: string;
		/** The group's `aria-labelledby`. */
		labelledby?: string;
		/** The column's inline size. */
		width?: string;
		messages?: Partial<Messages>;
		theme?: string;
	} = $props();

	// A rerender sets every prop again, so these change one prop of the Pager and no other.
	let firstDropped = $state(false);
	let statusSet: string | undefined = $state();

	/** Unsets the Pager's `onFirst`. */
	export function dropFirst() {
		firstDropped = true;
	}

	/** Sets the Pager's `status`. */
	export function setStatus(value: string) {
		statusSet = value;
	}
</script>

<Config {messages}>
	<div data-theme={theme} class="frame">
		<h2 id="pager-title">Hosts</h2>
		<div data-testid="column" style:inline-size={width}>
			{#if mode === 'append'}
				<Pager
					mode="append"
					{hasNext}
					{onNext}
					{loading}
					status={statusSet ?? status}
					aria-label={label}
					aria-labelledby={labelledby}
				/>
			{:else}
				<Pager
					{hasNext}
					{hasFirst}
					{onNext}
					onFirst={firstDropped ? undefined : onFirst}
					{loading}
					status={statusSet ?? status}
					aria-label={label}
					aria-labelledby={labelledby}
				/>
			{/if}
		</div>
	</div>
</Config>

<style>
	.frame {
		padding: var(--palta-space-4);
		background-color: var(--palta-color-surface-canvas);
	}
</style>
