<!--
@component
A list of jobs with their reasons in a panel the user resizes, beside the details of a job. The
paused job's reason fits on two lines at the list's default width and is cut at its minimum.
-->
<script lang="ts">
	import { Resizable, StatusBadge } from '#lib';
	import Frame from '../resizable/Frame.svelte';
	import { panelJobs } from './data.js';
</script>

<Frame size="short">
	<Resizable.Group>
		<Resizable.Panel defaultSize={360} minSize={240} maxSize={480} unit="px">
			<ul class="panel-jobs">
				{#each panelJobs as job (job.name)}
					<li>
						<span class="name">{job.name}</span>
						<StatusBadge state={job.state} reason={job.reason}>{job.label}</StatusBadge>
					</li>
				{/each}
			</ul>
		</Resizable.Panel>
		<Resizable.Handle aria-label="Resize jobs" />
		<Resizable.Panel minSize={96} unit="px">
			<div class="panel-details">
				<h3>Mirror sync</h3>
				<dl>
					<div>
						<dt>Schedule</dt>
						<dd>Hourly</dd>
					</div>
					<div>
						<dt>Source</dt>
						<dd>Registry</dd>
					</div>
				</dl>
			</div>
		</Resizable.Panel>
	</Resizable.Group>
</Frame>

<style>
	.panel-jobs {
		display: grid;
		align-content: start;
		gap: var(--palta-space-3);
		margin: 0;
		padding: var(--palta-space-4);
		list-style: none;
	}

	.panel-jobs li {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-1);
	}

	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.panel-details {
		display: grid;
		align-content: start;
		gap: var(--palta-space-3);
		padding: var(--palta-space-4);
	}

	.panel-details h3 {
		margin: 0;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-strong);
	}

	.panel-details dl {
		display: grid;
		gap: var(--palta-space-3);
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.panel-details dt {
		color: var(--palta-color-content-secondary);
	}

	.panel-details dd {
		margin: 0;
		color: var(--palta-color-content-primary);
	}
</style>
