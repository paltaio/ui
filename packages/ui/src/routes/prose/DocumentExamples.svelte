<!--
@component
The examples of Prose at `size="document"`, with section headings from h2 and from h3.
-->
<script lang="ts">
	import { CodeBlock, Prose } from '#lib';
	import Example from '../Example.svelte';

	const backupRun = [
		'backup-agent run --job nightly --dry-run',
		'backup-agent run --job nightly',
		'backup-agent snapshots --job nightly --last 3',
		'backup-agent check --job nightly --read-data-subset 5%'
	].join('\n');
</script>

<Example title="A documentation page">
	<Prose size="document" class="document">
		<h2>Configure the backup job</h2>
		<p>
			Each backup job reads its settings from <code>backup.toml</code> in the directory of the job. The
			file lists the paths to copy, when to start, and how long to keep each snapshot; a setting the file
			leaves out takes the default from the table below.
		</p>
		<p>
			Changes apply at the next run. To try them without writing a snapshot, run the job with
			<code>--dry-run</code>, which prints the files it would upload and the snapshots it would
			prune. Use <code>backup-agent validate</code> to check the file first, or read the
			<a href="https://example.com/docs/backup/settings">full list of settings</a> for every option the
			job takes.
		</p>
		<h3>Choose what to copy</h3>
		<ul>
			<li>Paths are absolute and copied with every file and directory below them.</li>
			<li>
				Patterns in <code>exclude</code> leave files out of every path:
				<ul>
					<li>a pattern without a slash matches a file name at any depth;</li>
					<li>a pattern that starts with a slash matches from the top of each path.</li>
				</ul>
			</li>
			<li>Files that change while the job reads them are copied again at the next run.</li>
		</ul>
		<h4>Retention</h4>
		<p>
			After each run the job prunes the snapshots its retention settings no longer keep. A snapshot
			counts once for each rule it matches, so the first daily snapshot of a month is also that
			month's snapshot.
		</p>
		<table>
			<thead>
				<tr>
					<th>Setting</th>
					<th>Type</th>
					<th>Default</th>
					<th>Range</th>
					<th>Note</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<td><code>schedule.start</code></td>
					<td>Time</td>
					<td>02:00</td>
					<td>00:00-23:59</td>
					<td>Host's local time</td>
				</tr>
				<tr>
					<td><code>schedule.timeout</code></td>
					<td>Duration</td>
					<td>60m</td>
					<td>5m-24h</td>
					<td>Stops the upload</td>
				</tr>
				<tr>
					<td><code>retention.daily</code></td>
					<td>Integer</td>
					<td>7</td>
					<td>0-365</td>
					<td>0 keeps none</td>
				</tr>
				<tr>
					<td><code>retention.monthly</code></td>
					<td>Integer</td>
					<td>6</td>
					<td>0-120</td>
					<td>First of each month</td>
				</tr>
			</tbody>
		</table>
		<blockquote>
			<p>
				A snapshot only counts once its upload finishes. A run that stops early leaves no snapshot,
				and the next run prunes the data it uploaded.
			</p>
		</blockquote>
		<h3>Run the job by hand</h3>
		<p>
			A run by hand uses the same settings as the scheduled one. Try it first, then write a
			snapshot, list the last three, and check part of the stored data against its checksums:
		</p>
		<CodeBlock code={backupRun} language="sh" />
	</Prose>
</Example>

<Example title="Headings one level down">
	<Prose size="document" class="document">
		<h3>Restore a snapshot</h3>
		<p>
			Restores write to a new directory and never replace the files a running service reads. Pick
			the snapshot by its date or by its short id.
		</p>
		<h4>Restore to a scratch directory</h4>
		<p>
			The target directory must be empty. The restore keeps each file's owner, mode and time, so run
			it as the user that owns the data.
		</p>
		<h5>Check the restored files</h5>
		<p>
			Compare the restored tree with the snapshot before a service reads it. The check reads every
			file and reports the ones whose checksum differs.
		</p>
		<h6>Restore times</h6>
		<p>
			A restore reads at about the speed of the slowest connection to the backup store, so a large
			database can take longer to restore than it took to back up.
		</p>
	</Prose>
</Example>

<style>
	/* The stage is a wrapping row; a document fills it up to its own measure. */
	:global(.palta-prose.document) {
		inline-size: 100%;
	}
</style>
