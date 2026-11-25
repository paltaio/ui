<!--
Twelve rows in a `ListRowList`, with J and K bound to its `focusNext()` and `focusPrevious()` in a
scope active while focus is in the list. Delete in a row's menu removes the row, and the button
under the list puts the rows back.
-->
<script lang="ts">
	import {
		Button,
		Config,
		defineHotkey,
		hotkey,
		hotkeyScope,
		ListRow,
		ListRowList,
		Time
	} from '#lib';
	import ActionsMenu from './ActionsMenu.svelte';
	import { manyDocs, now, type Doc } from './data.js';

	const nextRow = defineHotkey({ id: 'list.next', keys: 'j', label: 'Next row' });
	const previousRow = defineHotkey({ id: 'list.previous', keys: 'k', label: 'Previous row' });

	let docs: readonly Doc[] = $state.raw(manyDocs());
	let focused = $state('');
	let list: ReturnType<typeof ListRowList> | undefined = $state();

	const scope = hotkeyScope({ activation: 'focus' });
	hotkey(nextRow, () => list?.focusNext());
	hotkey(previousRow, () => list?.focusPrevious());
</script>

<div class="keys">
	<Config {now}>
		<ListRowList bind:this={list} label="Documents" {@attach scope.attach}>
			{#each docs as doc (doc.id)}
				<ListRow
					href={`#${doc.id}`}
					title={doc.title}
					description={doc.project}
					unread={doc.unread}
					selected={doc.selected}
					disabled={doc.disabled}
					onfocusin={() => (focused = doc.title)}
				>
					{#snippet meta()}<Time
							value={now - doc.ago}
							relative
							exact={false}
							timeZone="UTC"
						/>{/snippet}
					{#snippet actions()}
						<ActionsMenu
							title={doc.title}
							onChoose={(action) => {
								if (action === 'Delete') docs = docs.filter((other) => other !== doc);
							}}
						/>
					{/snippet}
				</ListRow>
			{/each}
		</ListRowList>
	</Config>
	<div class="status">
		<output>Focused: {focused || 'none'}</output>
		<Button size="sm" onclick={() => (docs = manyDocs())}>Restore the rows</Button>
	</div>
</div>

<style>
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-2);
	}

	.keys {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 28rem);
	}
</style>
