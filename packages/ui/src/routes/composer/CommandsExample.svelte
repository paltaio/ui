<!--
A composer driven by buttons through its methods: insert a file label, mark it uploaded, remove it,
clear, focus, and set a value.
-->
<script lang="ts">
	import { Button, emptyValue, type ComposerValue } from '#lib';
	import { Composer } from '#lib/composer.js';
	import { mentionOf, people } from './data.js';

	let composer: ReturnType<typeof Composer.Root> | undefined = $state();
	let value: ComposerValue = $state(emptyValue());
	let inserted: string[] = $state.raw([]);
	let next = 1;

	function insert() {
		const ids = composer?.insertLabel({ kind: 'file', text: `report-${next++}.pdf` }) ?? [];
		for (const id of ids) composer?.updateLabel(id, { status: 'uploading' });
		inserted = [...inserted, ...ids];
	}

	function markUploaded() {
		const id = inserted.at(-1);
		if (id) composer?.updateLabel(id, { status: 'ready', data: { upload: `up-${id}` } });
	}

	function remove() {
		const id = inserted.at(-1);
		if (!id) return;
		composer?.removeLabel(id);
		inserted = inserted.slice(0, -1);
	}

	function setValue() {
		value = {
			version: 1,
			pieces: [
				'Ask ',
				{ type: 'label', id: 'set-ana', ...mentionOf(people[0]) },
				' about ',
				{ type: 'label', id: 'set-file', kind: 'file', text: 'budget.xlsx' },
				' before Friday.'
			]
		};
	}
</script>

<div class="demo">
	<div class="buttons">
		<Button size="sm" onclick={insert}>Insert label</Button>
		<Button size="sm" onclick={markUploaded}>Mark uploaded</Button>
		<Button size="sm" onclick={remove}>Remove label</Button>
		<Button size="sm" onclick={() => composer?.clear()}>Clear</Button>
		<Button size="sm" onclick={() => composer?.focus()}>Focus</Button>
		<Button size="sm" onclick={setValue}>Set value</Button>
	</div>
	<Composer.Root bind:this={composer} bind:value class="composer">
		<Composer.Input label="Message" placeholder="Write a message" />
		<Composer.Send />
	</Composer.Root>
</div>

<style>
	.demo {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 36rem);
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}

	.demo :global(.composer) {
		display: flex;
		align-items: flex-end;
		gap: var(--palta-space-2);
	}
</style>
