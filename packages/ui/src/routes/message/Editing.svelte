<script lang="ts">
	import { flushSync } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { Button, Message, Prose, Textarea } from '#lib';
	import { iconEdit } from '#lib/icons/index.js';
	import { getAppearance } from '../appearance.js';
	import { at, utc } from './times.js';

	let text = $state('Run the storage suite on the arm64 runner too, and post the timings here.');
	let draft = $state('');
	let editing = $state(false);
	/** Set when an edit ends, so the Edit button takes focus as it comes back. */
	let returning = false;

	const appearance = getAppearance();

	/**
	 * Runs `update` inside a view transition, so the bubble morphs between its two sizes. Without
	 * view transitions, or with reduced motion from the system or the gallery switch, the swap is
	 * immediate.
	 */
	function swap(update: () => void) {
		const still = appearance.reducedMotion || prefersReducedMotion.current;
		if (still || typeof document.startViewTransition !== 'function') update();
		else document.startViewTransition(() => flushSync(update));
	}

	function edit() {
		swap(() => {
			draft = text;
			editing = true;
		});
	}

	function close(save: boolean) {
		swap(() => {
			if (save && draft.trim()) text = draft.trim();
			returning = true;
			editing = false;
		});
	}

	const focus = (node: HTMLElement) => node.focus();
	const focusIfReturning = (node: HTMLElement) => {
		if (returning) node.focus();
	};
</script>

<div class="demo">
	<div class="thread">
		<Message.Root align="end" variant="bubble" label="You said">
			<Message.Header>
				<Message.Time value={at(14, 12)} format={utc} />
			</Message.Header>
			<Message.Body class={['edited', editing && 'editor']}>
				{#if editing}
					<Textarea
						class="edited-text"
						aria-label="Edit message"
						bind:value={draft}
						maxRows={8}
						onkeydown={(event) => {
							// Safari fires the keydown that ends a composition after compositionend, with keyCode 229.
							if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229)
								close(false);
						}}
						{@attach focus}
					/>
					<div class="editor-actions">
						<Button size="sm" variant="ghost" onclick={() => close(false)}>Cancel</Button>
						<Button size="sm" variant="primary" onclick={() => close(true)}>Save</Button>
					</div>
				{:else}
					<Prose class="edited-text"><p>{text}</p></Prose>
				{/if}
			</Message.Body>
			{#if !editing}
				<Message.Actions class="edit-actions">
					<Button
						size="sm"
						variant="ghost"
						icon={iconEdit}
						aria-label="Edit"
						onclick={edit}
						{@attach focusIfReturning}
					/>
				</Message.Actions>
			{/if}
		</Message.Root>
	</div>
</div>
