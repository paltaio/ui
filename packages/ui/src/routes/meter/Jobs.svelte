<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button, Progress } from '#lib';

	const id = $props.id();

	let upload = $state(30);
	let job: number | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	function step() {
		job = Math.min((job ?? 0) + 5, 100);
		timer = job < 100 ? setTimeout(step, 150) : undefined;
	}

	function run() {
		clearTimeout(timer);
		job = 0;
		timer = setTimeout(step, 150);
	}

	onDestroy(() => clearTimeout(timer));
</script>

<div class="jobs">
	<div class="job">
		<div class="head">
			<span id="{id}-upload">Uploading the backup</span>
			<span class="value"><bdi>{upload === 100 ? 'Done' : `${upload}%`}</bdi></span>
		</div>
		<Progress aria-labelledby="{id}-upload" value={upload} />
		<div class="actions">
			<Button
				size="sm"
				disabled={upload === 100}
				onclick={() => (upload = Math.min(upload + 10, 100))}
			>
				Add 10%
			</Button>
			<Button size="sm" variant="ghost" onclick={() => (upload = 0)}>Reset</Button>
		</div>
	</div>

	<div class="job">
		<div class="head">
			<span id="{id}-image">Building the image</span>
			<span class="value">Done</span>
		</div>
		<Progress aria-labelledby="{id}-image" value={100} />
	</div>

	<div class="job">
		<div class="head">
			<span id="{id}-export">Exporting logs</span>
			<span class="value"><bdi>3 of 5 steps</bdi></span>
		</div>
		<Progress aria-labelledby="{id}-export" value={3} max={5} valueText="3 of 5 steps" />
	</div>

	<div class="job">
		<div class="head">
			<span id="{id}-build">Starting the build</span>
		</div>
		<Progress aria-labelledby="{id}-build" />
	</div>

	<div class="job">
		<div class="head">
			<span id="{id}-run">Restoring the snapshot</span>
			<span class="value">
				<bdi>{job === undefined ? 'Not started' : job === 100 ? 'Done' : `${job}%`}</bdi>
			</span>
		</div>
		<Progress aria-labelledby="{id}-run" value={job ?? 0} />
		<div class="actions">
			<Button size="sm" onclick={run}>Run a job</Button>
		</div>
	</div>
</div>

<style>
	.jobs {
		display: grid;
		gap: var(--palta-space-6);
		inline-size: min(100%, 24rem);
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
		gap: var(--palta-space-2);
		margin-block-start: var(--palta-space-1);
	}
</style>
