<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { Button, Message, Prose, type MessageReveal } from '#lib';
	import { iconClone, iconRefresh } from '#lib/icons/index.js';

	const messages: { label: string; text: string; reveal: MessageReveal }[] = [
		{
			label: 'Hover message 1',
			text: 'The arm64 build passes the link step now.',
			reveal: 'hover'
		},
		{
			label: 'Hover message 2',
			text: 'The storage suite runs one worker per core and finishes in fifty seconds.',
			reveal: 'hover'
		},
		{
			label: 'Hover message 3',
			text: 'The end-to-end suite moved to the last stage of the pipeline.',
			reveal: 'hover'
		},
		{
			label: 'Always visible message',
			text: 'The build is on staging, and the release notes list the three changes above.',
			reveal: 'always'
		}
	];

	const actions = [
		{ name: 'Copy', icon: iconClone },
		{ name: 'Retry', icon: iconRefresh }
	];

	const presses: Record<string, number> = $state({ Copy: 0, Retry: 0 });

	const coarse = new MediaQuery('any-pointer: coarse', false);
	const fine = new MediaQuery('pointer: fine', true);
	const hover = new MediaQuery('hover: hover', true);
	const pointer = $derived(
		coarse.current
			? 'Pointer: coarse'
			: `Pointer: ${fine.current ? 'fine' : 'none'}${hover.current ? ', hover' : ''}`
	);
</script>

<div class="demo">
	<div class="thread">
		{#each messages as message (message.label)}
			<Message.Root label={message.label}>
				<Message.Body>
					<Prose><p>{message.text}</p></Prose>
				</Message.Body>
				<Message.Actions reveal={message.reveal}>
					{#each actions as action (action.name)}
						<Button
							size="sm"
							variant="ghost"
							icon={action.icon}
							aria-label={action.name}
							onclick={() => presses[action.name]++}
						/>
					{/each}
				</Message.Actions>
			</Message.Root>
		{/each}
	</div>
	<div class="readout">
		{#each actions as { name } (name)}
			<p>{name} pressed {presses[name]} {presses[name] === 1 ? 'time' : 'times'}</p>
		{/each}
		<p>{pointer}</p>
	</div>
</div>
