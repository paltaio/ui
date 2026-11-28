<!--
@component
Two focus scopes side by side, "Editor" and "Panel", each with a textarea and buttons. With
`notes` the Editor also holds a "Notes editor" and binds `mod+k` with `inText`; with `log` the
backtick toggles the log in the document scope.
-->
<script lang="ts">
	import { Textarea } from '#lib';
	import LogKey from './LogKey.svelte';
	import Region from './Region.svelte';
	import ShortcutButton from './ShortcutButton.svelte';
	import { clear, closePanel, insertLink, send, tabs } from './keys.js';

	let {
		onFire,
		notes = false,
		log = false,
		onToggleLog
	}: {
		onFire: (id: string) => void;
		notes?: boolean;
		log?: boolean;
		onToggleLog?: () => void;
	} = $props();

	let text = $state('');
	let tab = $state(1);
	let panelOpen = $state(true);

	function openTab(n: number) {
		tab = n;
		panelOpen = true;
	}
</script>

{#if log}
	<LogKey {onFire} onToggle={onToggleLog} />
{/if}

<div class="scopes">
	<Region
		title="Editor"
		{onFire}
		bindings={[
			{ definition: send },
			{
				definition: clear,
				run: () => {
					text = '';
				}
			},
			...(notes ? [{ definition: insertLink, options: { inText: true } }] : [])
		]}
	>
		{#snippet children([sending, clearing])}
			<Textarea aria-label="Editor text" rows={2} bind:value={text} />
			{#if notes}
				<div
					class="notes"
					contenteditable="true"
					role="textbox"
					tabindex="0"
					aria-label="Notes editor"
					aria-multiline="true"
				></div>
			{/if}
			<div class="buttons">
				<ShortcutButton definition={send} binding={sending} onclick={() => onFire(send.id)} />
				<ShortcutButton
					definition={clear}
					binding={clearing}
					onclick={() => {
						text = '';
						onFire(clear.id);
					}}
				/>
			</div>
		{/snippet}
	</Region>

	<Region
		title="Panel"
		{onFire}
		bindings={[
			{
				definition: closePanel,
				run: () => {
					panelOpen = false;
				}
			},
			...tabs.map((definition, index) => ({ definition, run: () => openTab(index + 1) }))
		]}
	>
		{#snippet children([closing, ...picking])}
			<Textarea aria-label="Panel text" rows={2} />
			<div class="buttons">
				<ShortcutButton
					definition={closePanel}
					binding={closing}
					onclick={() => {
						panelOpen = false;
						onFire(closePanel.id);
					}}
				/>
				{#each tabs as definition, index (definition.id)}
					<ShortcutButton
						{definition}
						binding={picking[index]}
						pressed={tab === index + 1}
						onclick={() => {
							openTab(index + 1);
							onFire(definition.id);
						}}
					/>
				{/each}
			</div>
			<p class="state">{panelOpen ? `Tab ${tab} open` : 'Panel closed'}</p>
		{/snippet}
	</Region>
</div>

<style>
	.scopes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}

	.notes {
		min-block-size: 3lh;
		padding: var(--palta-space-2);
		border-radius: var(--palta-radius-md);
		box-shadow: inset 0 0 0 1px var(--palta-color-border-default);
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.state {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	/* Forced colors drop the box shadow that edges the notes, so they take an outline. */
	@media (forced-colors: active) {
		.notes:not(:focus-visible) {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
