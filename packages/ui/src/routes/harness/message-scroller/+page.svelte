<!--
A test page, not in the gallery's navigation: one transcript whose stream arrives in tasks, as
network tokens do. With `?overlays`, the host message holds a Tooltip and a Popover, opened by
"Open overlays". With `?listener=read`, an app `scroll` listener on the viewport reads the box of a
message; with `?listener=position` it places a fixed marker next to that message with floating-ui,
adding the marker on the first scroll.
-->
<script lang="ts">
	import { computePosition } from '@floating-ui/dom';
	import { on } from 'svelte/events';
	import { page } from '$app/state';
	import { Button, MessageScroller, Popover, Tooltip } from '#lib';

	interface Item {
		id: number;
		text: string;
	}

	const total = 600;
	const shown = 200;
	const words = 'the build passed on all three runners and the archive matches its checksum'.split(
		' '
	);
	const make = (id: number): Item => ({
		id,
		text: `Message ${id}: ${words.slice(0, 6 + (id % 7)).join(' ')}.`
	});

	const overlays = page.url.searchParams.has('overlays');
	const listener = page.url.searchParams.get('listener');

	let first = $state(total - shown + 1);
	let items: Item[] = $state(Array.from({ length: shown }, (_, i) => make(total - shown + 1 + i)));
	let host = $state(total - 1);
	let tooltipOpen = $state(false);
	let popoverOpen = $state(false);
	let running = $state(false);
	let chunks = $state(0);
	let status = $state('');
	let loading = false;
	let viewport: HTMLDivElement | null = $state(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function step() {
		const last = items.at(-1);
		if (last) last.text += ` ${words[chunks % words.length]}`;
		chunks++;
		if (running) timer = setTimeout(step, 16);
	}

	function toggle() {
		running = !running;
		clearTimeout(timer);
		if (running) timer = setTimeout(step, 16);
	}

	function loadOlder() {
		if (loading || first <= 1) return;
		loading = true;
		setTimeout(() => {
			const from = Math.max(1, first - 100);
			const older = Array.from({ length: first - from }, (_, i) => make(from + i));
			items = [...older, ...items];
			first = from;
			loading = false;
			status = `${older.length} older messages loaded`;
		}, 600);
	}

	$effect(() => {
		const node = viewport;
		if (!node || !listener) return;
		let marker: HTMLElement | null = null;
		const read = () => {
			const message = node.querySelector<HTMLElement>('[data-message]');
			if (!message) return;
			if (listener !== 'position') {
				message.getBoundingClientRect();
				return;
			}
			if (!marker) {
				marker = document.createElement('div');
				marker.style.cssText = 'position:fixed;top:0;left:0;width:100px;height:40px;background:red';
				document.body.append(marker);
			}
			const target = marker;
			void computePosition(message, target, { strategy: 'fixed' }).then(({ x, y }) => {
				target.style.left = `${x}px`;
				target.style.top = `${y}px`;
			});
		};
		const off = on(node, 'scroll', read, { passive: true });
		return () => {
			off();
			marker?.remove();
		};
	});

	$effect(() => () => clearTimeout(timer));
</script>

<h1>MessageScroller harness</h1>

<div class="controls">
	<Button aria-pressed={running ? 'true' : 'false'} onclick={toggle}>
		{running ? 'Stop stream' : 'Start stream'}
	</Button>
	<label>Host message <input type="number" bind:value={host} /></label>
	<label>
		<input
			type="checkbox"
			checked={tooltipOpen && popoverOpen}
			onchange={(event) => {
				tooltipOpen = popoverOpen = event.currentTarget.checked;
			}}
		/>
		Open overlays
	</label>
	<output data-testid="chunks">{chunks}</output>
</div>

<div class="frame">
	<MessageScroller.Root
		label="Harness transcript"
		{status}
		onReachStart={loadOlder}
		style="block-size: 400px"
	>
		<MessageScroller.Viewport bind:viewportRef={viewport}>
			{#snippet start()}
				<p>{first > 1 ? 'Older messages load as you scroll up' : 'Start of the session'}</p>
			{/snippet}
			{#each items as item (item.id)}
				<article class="message" data-message={item.id}>
					<p>{item.text}</p>
					{#if overlays && item.id === host}
						<div class="tools">
							<Tooltip.Provider delayDuration={0}>
								<Tooltip.Root bind:open={tooltipOpen}>
									<Tooltip.Trigger>Details</Tooltip.Trigger>
									<Tooltip.Content>Ran on three runners</Tooltip.Content>
								</Tooltip.Root>
							</Tooltip.Provider>
							<Popover.Root bind:open={popoverOpen}>
								<Popover.Trigger>Options</Popover.Trigger>
								<Popover.Content aria-label="Message options">
									<p>Copy, quote or share this message.</p>
								</Popover.Content>
							</Popover.Root>
						</div>
					{/if}
				</article>
			{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
</div>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-3);
		align-items: center;
		margin-block: var(--palta-space-4);
	}

	.frame {
		inline-size: min(100%, 640px);
	}

	.message {
		padding: var(--palta-space-2) var(--palta-space-3);
	}

	.message p {
		margin: 0;
	}

	.tools {
		display: flex;
		gap: var(--palta-space-2);
	}
</style>
