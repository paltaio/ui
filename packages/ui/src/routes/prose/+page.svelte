<script lang="ts">
	import { Card, CodeBlock, CopyButton, Prose } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import CollapseExamples from './CollapseExamples.svelte';
	import DocumentExamples from './DocumentExamples.svelte';

	const log = [
		'02:00:04 INFO  backup started: repository=s3:https://backups.example.com/nightly host=db-primary paths=/var/lib/postgresql/16/main',
		'02:41:17 WARN  upload retry 3/5 for pack 9c41e2f0a7b3d58e: connection reset by peer after 104857600 bytes',
		'02:58:30 ERROR backup failed: context deadline exceeded after 58m26s, 212.4 GB of 240.1 GB uploaded'
	].join('\n');

	const restore = [
		'restic -r s3:https://backups.example.com/nightly restore latest --target /var/lib/postgresql/restore --include /var/lib/postgresql/16/main --verbose',
		'pg_ctl -D /var/lib/postgresql/restore/var/lib/postgresql/16/main -o "-p 5433 -c archive_mode=off" start'
	].join('\n');

	const release =
		'rsync -a --delete --exclude node_modules ./build/ deploy@web-01:/srv/releases/2026-11-26/';

	const projectId = 'prj_7f3c9a12e4b8d605';
	const apiKey = 'key_V2xq8NcR4mT0bZ7aLp3sHd9Kf6Ye1Wu5';
	const maskedKey = `${apiKey.slice(0, 4)}${'*'.repeat(12)}${apiKey.slice(-4)}`;

	const hookUrl = 'https://hooks.example.com/t/7f3c9a12e4b8';
	const installCommand = 'npm install example-package';
	const sunkenKey = 'key_2b81f0c7d94e6a3591';

	let message = $state('');
	let labelMessage = $state('');
	const blocked = () => (labelMessage = 'The browser blocked the clipboard.');
</script>

<ComponentPage name="Prose" imports={['CodeBlock', 'CopyButton', 'Prose']}>
	<Example title="A chat answer">
		<div class="column">
			<Prose>
				<h2>Why the nightly backup failed</h2>
				<p>
					The backup of <strong>db-primary</strong> ran out of time. The job has a 60 minute limit, and
					the upload slowed down after 02:40 when the connection to the backup store kept resetting. It
					stopped at 212.4 GB of 240.1 GB, so last night has no complete snapshot. The snapshot from the
					night before is complete and can be restored.
				</p>
				<h3>What went wrong</h3>
				<ul>
					<li>
						The upload retried the same pack five times:
						<ul>
							<li>each retry started the pack over from the first byte;</li>
							<li>
								the resets match a maintenance window on the storage side, from 02:30 to 03:15.
							</li>
						</ul>
					</li>
					<li>
						The database grew by 11% this week, from 216.3 GB to 240.1 GB, which leaves less room
						under the limit.
					</li>
					<li>
						The timeout is set in <code>backup.timeout</code> and has not changed since the job was created.
					</li>
				</ul>
				<h3>Recent runs</h3>
				<table>
					<thead>
						<tr>
							<th>Started</th>
							<th>Host</th>
							<th align="right">Duration</th>
							<th align="right">Uploaded</th>
							<th>Result</th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td>2026-10-07 02:00</td>
							<td>db-primary</td>
							<td align="right">41m 12s</td>
							<td align="right">216.3 GB</td>
							<td>Done</td>
						</tr>
						<tr>
							<td>2026-10-08 02:00</td>
							<td>db-primary</td>
							<td align="right">47m 55s</td>
							<td align="right">228.0 GB</td>
							<td>Done</td>
						</tr>
						<tr>
							<td>2026-10-09 02:00</td>
							<td>db-primary</td>
							<td align="right">58m 26s</td>
							<td align="right">212.4 GB</td>
							<td>Timed out</td>
						</tr>
					</tbody>
				</table>
				<p>The relevant lines from the job log:</p>
				<CodeBlock code={log} language="log" wrap />
				<blockquote>
					<p>
						A snapshot only counts once its upload finishes. A partial upload is pruned at the next
						run and takes no space after that.
					</p>
				</blockquote>
				<h3>What to do</h3>
				<ol>
					<li>
						Raise <code>backup.timeout</code> to <code>90m</code>, or move the job to 01:00, before
						the storage maintenance window.
					</li>
					<li>Run the backup again by hand to get a snapshot for today.</li>
					<li>
						Check that the snapshot from 2026-10-08 restores. To restore it to a scratch directory
						and start it on port 5433:
					</li>
				</ol>
				<CodeBlock code={restore} language="sh" />
				<hr />
				<p>
					The schedule and the timeout are on the
					<a href="https://example.com/jobs/nightly-backup">nightly backup job</a> page, and the
					storage maintenance windows are listed in the
					<a href="https://status.example.com/maintenance">status page</a>.
				</p>
			</Prose>
		</div>
	</Example>

	<Example title="Small">
		<div class="column narrow">
			<Prose size="small">
				<p>
					Disk usage on <strong>worker-03</strong> is at 91%. Most of it is old build caches:
				</p>
				<ul>
					<li><code>/var/cache/builds</code>: 38.2 GB</li>
					<li><code>/var/log/journal</code>: 4.1 GB</li>
				</ul>
				<p>Clearing caches older than 7 days frees about 31 GB:</p>
				<pre><code
						>find /var/cache/builds -mindepth 1 -maxdepth 1 -mtime +7 -exec rm -rf {'{}'} +</code
					></pre>
				<p>
					The <a href="https://example.com/hosts/worker-03">host page</a> shows usage over the last 30
					days.
				</p>
			</Prose>
		</div>
	</Example>

	<DocumentExamples />

	<Example title="CodeBlock without a language or a copy button">
		<div class="column">
			<CodeBlock code="systemctl restart backup.timer" />
			<CodeBlock code="journalctl -u backup.service --since today" copy={false} />
		</div>
	</Example>

	<Example title="CodeBlock without a language, long line">
		<div class="column">
			<CodeBlock code={release} />
		</div>
	</Example>

	<CollapseExamples />

	<Example title="CopyButton next to values">
		<div class="column">
			<dl class="settings">
				<div class="setting">
					<dt>Project ID</dt>
					<dd>
						<code>{projectId}</code>
						<CopyButton
							value={projectId}
							label="Copy project ID"
							onCopy={() => (message = 'Copied the project ID.')}
							onError={() => (message = 'The browser blocked the clipboard.')}
						/>
					</dd>
				</div>
				<div class="setting">
					<dt>API key</dt>
					<dd>
						<code>{maskedKey}</code>
						<CopyButton
							value={() => apiKey}
							label="Copy API key"
							onCopy={() => (message = 'Copied the API key.')}
							onError={() => (message = 'The browser blocked the clipboard.')}
						/>
					</dd>
				</div>
			</dl>
			<p class="status">{message}</p>
		</div>
	</Example>

	<Example title="CopyButton with a visible label">
		<div class="column">
			<div class="value-row">
				<code class="value">{hookUrl}</code>
				<CopyButton
					value={hookUrl}
					showLabel
					onCopy={() => (labelMessage = 'Copied the webhook URL.')}
					onError={blocked}
				/>
			</div>
			<div class="step">
				<div class="step-body">
					<p class="step-title">Install the package</p>
					<code class="value">{installCommand}</code>
				</div>
				<CopyButton
					value={installCommand}
					showLabel
					label="Copy command"
					onCopy={() => (labelMessage = 'Copied the install command.')}
					onError={blocked}
				/>
			</div>
			<div class="sunken">
				<code>{sunkenKey}</code>
				<CopyButton
					value={sunkenKey}
					showLabel
					variant="ghost"
					onCopy={() => (labelMessage = 'Copied the key.')}
					onError={blocked}
				/>
			</div>
			<div class="value-row">
				<code class="value">{hookUrl}</code>
				<CopyButton
					value={hookUrl}
					showLabel
					size="md"
					onCopy={() => (labelMessage = 'Copied the webhook URL.')}
					onError={blocked}
				/>
			</div>
			<p class="status">{labelMessage}</p>
		</div>
	</Example>

	<Example title="In a surface card">
		<div class="column">
			<Card.Root>
				<Card.Header>
					<Card.Title level={3}>Restore check</Card.Title>
				</Card.Header>
				<Card.Section>
					<Prose size="small">
						<p>Check that the last dump reads back:</p>
						<CodeBlock code="pg_restore --list nightly.dump" />
						<p>Then list the scratch directory it restores to:</p>
						<pre><code>ls -la /var/lib/postgresql/restore</code></pre>
					</Prose>
				</Card.Section>
			</Card.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		max-inline-size: 42rem;
	}

	.narrow {
		max-inline-size: 24rem;
	}

	.settings {
		display: grid;
		margin: 0;
	}

	.setting {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-1) var(--palta-space-4);
		padding-block: var(--palta-space-2);
	}

	.setting + .setting {
		border-block-start: 1px solid var(--palta-color-border-subtle);
	}

	dt {
		color: var(--palta-color-content-secondary);
	}

	dd {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		min-inline-size: 0;
		margin: 0;
	}

	dd code,
	:is(.value-row, .step, .sunken) code {
		overflow-wrap: anywhere;
		color: var(--palta-color-content-primary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.value-row,
	.step,
	.sunken {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.step,
	.sunken {
		justify-content: space-between;
	}

	.step {
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	.step-body {
		display: grid;
		gap: var(--palta-space-1);
		min-inline-size: 0;
	}

	.step-title {
		margin: 0;
		color: var(--palta-color-content-primary);
	}

	:is(.value-row, .step, .sunken) code {
		min-inline-size: 0;
	}

	.value {
		padding: calc((var(--palta-control-sm) - var(--palta-leading-mono)) / 2) var(--palta-space-2);
		border-radius: var(--palta-radius-sm);
		background-color: var(--palta-color-surface-base);
		box-shadow: inset 0 0 0 1px var(--palta-color-border-subtle);
	}

	.sunken {
		padding-block: var(--palta-space-1);
		padding-inline: var(--palta-space-3) var(--palta-space-1);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-base);
		box-shadow:
			inset 0 0 0 1px var(--palta-color-border-subtle),
			0 1px 0 var(--palta-color-edge-light);
	}

	.status {
		margin: 0;
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}

	/* Forced colors drop the shadow edges of these boxes, so they take an outline. */
	@media (forced-colors: active) {
		.value,
		.sunken {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
