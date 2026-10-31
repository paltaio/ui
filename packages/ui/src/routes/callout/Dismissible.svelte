<!--
Three dismissible callouts among fields: the first moves focus to the next field, the second
names the search field above it, and the third passes over a hidden button to the last field.
The output counts how many times the first callout was dismissed.
-->
<script lang="ts">
	import { Button, Callout, Input } from '#lib';
	import { iconBellFill } from '#lib/icons/index.js';

	const shown = $state({ notify: true, search: true, drafts: true });
	let calls = $state(0);
	let searchField: HTMLInputElement | null = $state(null);

	function reset() {
		Object.assign(shown, { notify: true, search: true, drafts: true });
	}
</script>

<div class="stack">
	{#if shown.notify}
		<Callout
			title="Get notified when a session needs you"
			icon={iconBellFill}
			onDismiss={() => {
				calls++;
				shown.notify = false;
			}}
		>
			A notification shows when a session waits for an answer.
			{#snippet actions()}
				<Button size="sm">Turn on notifications</Button>
			{/snippet}
		</Callout>
	{/if}
	<Input aria-label="Next field" placeholder="Next field" />
	<Input bind:ref={searchField} type="search" aria-label="Search" placeholder="Search" />
	{#if shown.search}
		<Callout
			tone="info"
			title="Search covers every project"
			focusAfterDismiss={() => searchField}
			onDismiss={() => (shown.search = false)}
		>
			Type in the field above to find a session in any project.
		</Callout>
	{/if}
	{#if shown.drafts}
		<Callout title="Drafts stay on this device" onDismiss={() => (shown.drafts = false)}>
			Sign in on another device to see them there.
		</Callout>
	{/if}
	<button type="button" class="restore">Restore drafts</button>
	<Input aria-label="Last field" placeholder="Last field" />
	<div class="row">
		<output>Dismissed {calls} {calls === 1 ? 'time' : 'times'}</output>
		<Button size="sm" onclick={reset}>Reset</Button>
	</div>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.restore {
		display: none;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
