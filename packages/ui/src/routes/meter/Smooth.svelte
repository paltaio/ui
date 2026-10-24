<!--
A token count and an upload fed by timers. The first context bar and the upload are smooth; the
second context bar has the default motion.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button, Progress } from '#lib';
	import Usage from './Usage.svelte';

	const id = $props.id();
	const limit = 160_000;
	const count = new Intl.NumberFormat('en');

	let tokens = $state(0);
	/** Unset while the upload waits for the server; null before it starts. */
	let upload: number | undefined | null = $state(null);
	let running = $state(false);
	/** Changed by Show again, which renders the bars anew. */
	let shown = $state(0);

	let streamTimer: ReturnType<typeof setTimeout> | undefined;
	let uploadTimer: ReturnType<typeof setTimeout> | undefined;

	const between = (low: number, high: number) => low + Math.round(Math.random() * (high - low));

	const text = $derived(`${count.format(tokens)} of ${count.format(limit)} tokens`);
	const rows = $derived([
		{ label: 'Context', value: tokens, max: limit, text, smooth: true },
		{ label: 'Context, default', value: tokens, max: limit, text }
	]);
	const uploadText = $derived(
		upload === null
			? 'Not started'
			: upload === undefined
				? 'Waiting for the server'
				: upload === 100
					? 'Done'
					: `${upload}%`
	);

	function stream() {
		tokens = Math.min(tokens + between(200, 1200), limit);
		streamTimer = tokens < limit ? setTimeout(stream, between(60, 140)) : undefined;
		if (!streamTimer && uploadTimer === undefined) running = false;
	}

	function advance() {
		upload = Math.min((upload ?? -1) + 1, 100);
		uploadTimer = upload < 100 ? setTimeout(advance, 50) : undefined;
		if (!uploadTimer && streamTimer === undefined) running = false;
	}

	function stop() {
		clearTimeout(streamTimer);
		clearTimeout(uploadTimer);
		streamTimer = uploadTimer = undefined;
		running = false;
	}

	function start() {
		stop();
		running = true;
		if (tokens < limit) streamTimer = setTimeout(stream, between(60, 140));
		if (upload === null) upload = undefined;
		if (upload === undefined) uploadTimer = setTimeout(advance, 1000);
		else if (upload < 100) uploadTimer = setTimeout(advance, 50);
		if (streamTimer === undefined && uploadTimer === undefined) running = false;
	}

	function reset() {
		stop();
		tokens = 0;
		upload = null;
	}

	onDestroy(stop);
</script>

<div class="smooth">
	<div class="bars">
		{#key shown}
			<Usage {rows} />
			<div class="job">
				<div class="head">
					<span id="{id}-upload">Uploading the backup</span>
					<span class="value"><bdi>{uploadText}</bdi></span>
				</div>
				<Progress aria-labelledby="{id}-upload" value={upload === null ? 0 : upload} smooth />
			</div>
		{/key}
	</div>
	<div class="actions">
		<Button size="sm" disabled={running} onclick={start}>Start</Button>
		<Button size="sm" variant="ghost" disabled={!running} onclick={stop}>Stop</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
		<Button size="sm" variant="ghost" onclick={() => shown++}>Show again</Button>
	</div>
</div>

<style>
	.smooth {
		display: grid;
		gap: var(--palta-space-6);
		inline-size: min(100%, 36rem);
	}

	.bars {
		display: grid;
		gap: var(--palta-space-6);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.job {
		display: grid;
		gap: var(--palta-space-2);
	}

	.head {
		display: flex;
		justify-content: space-between;
		gap: var(--palta-space-3);
		color: var(--palta-color-content-primary);
	}

	.value {
		color: var(--palta-color-content-secondary);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}
</style>
