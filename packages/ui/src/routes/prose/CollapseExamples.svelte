<!--
@component
The examples of CodeBlock with `collapse`.
-->
<script lang="ts">
	import { CodeBlock } from '#lib';
	import Example from '../Example.svelte';

	const retry = [
		'export interface RetryOptions {',
		'\t/** Attempts in total, the first one included. */',
		'\tattempts: number;',
		'\t/** Wait before the second attempt, in milliseconds. */',
		'\tdelay: number;',
		'\t/** Each wait is this many times the one before it. */',
		'\tfactor: number;',
		'\t/** Longest wait between two attempts, in milliseconds. */',
		'\tmaxDelay: number;',
		'}',
		'const defaults: RetryOptions = { attempts: 5, delay: 200, factor: 2, maxDelay: 5_000 };',
		'',
		'/** The wait before attempt `attempt`, counted from 1, with up to 20% of jitter. */',
		'export function backoff(attempt: number, options: RetryOptions = defaults): number {',
		'\tconst wait = Math.min(options.delay * options.factor ** (attempt - 2), options.maxDelay);',
		'\treturn Math.round(wait * (0.8 + Math.random() * 0.2));',
		'}',
		'',
		'/** Calls `task` until it resolves or the attempts run out, and throws the last error. */',
		'export async function retry<T>(',
		'\ttask: (attempt: number) => Promise<T>,',
		'\toptions: RetryOptions = defaults',
		'): Promise<T> {',
		'\tlet last: unknown;',
		'\tfor (let attempt = 1; attempt <= options.attempts; attempt++) {',
		'\t\tif (attempt > 1) await new Promise((done) => setTimeout(done, backoff(attempt, options)));',
		'\t\ttry {',
		'\t\t\treturn await task(attempt);',
		'\t\t} catch (error) {',
		'\t\t\tlast = error;',
		'\t\t}',
		'\t}',
		'\tthrow last;',
		'}'
	].join('\n');

	const rotate = [
		'#!/bin/sh',
		'set -eu',
		'cd /var/log/backup',
		'find . -name "*.log" -mtime +14 -delete',
		'gzip --best ./*.log.1',
		'df -h /var/log',
		'du -sh /var/log/backup',
		'echo "log rotation done"'
	].join('\n');

	const jobLog = [
		'2026-11-30 02:00:01 INFO  job nightly started on db-primary, 3 paths, limit 90m',
		'2026-11-30 02:00:02 INFO  scanning /var/lib/postgresql/16/main for changed files since the last snapshot',
		'2026-11-30 02:03:48 INFO  scan done: 18,204 files, 241.7 GB, 6.2 GB changed',
		'2026-11-30 02:03:49 INFO  upload started to the backup store, 4 connections',
		'2026-11-30 02:11:15 WARN  connection 3 reset by the backup store after 412 MB, retrying the pack from its first byte',
		'2026-11-30 02:11:17 INFO  connection 3 open again',
		'2026-11-30 02:19:42 INFO  uploaded 3.1 GB of 6.2 GB',
		'2026-11-30 02:27:03 WARN  connection 1 slowed to 2.4 MB/s for 90 seconds',
		'2026-11-30 02:34:50 INFO  uploaded 6.2 GB of 6.2 GB',
		'2026-11-30 02:34:51 INFO  writing the snapshot index',
		'2026-11-30 02:35:20 INFO  snapshot 4c1e9a07 saved, 241.7 GB in total, 6.2 GB new',
		'2026-11-30 02:35:21 INFO  pruning snapshots older than the retention policy keeps',
		'2026-11-30 02:36:09 INFO  removed 2 snapshots and 14.8 GB of packs no snapshot uses',
		'2026-11-30 02:36:10 INFO  checking 5% of the stored data against its checksums',
		'2026-11-30 02:41:33 INFO  check done, no errors',
		'2026-11-30 02:41:33 INFO  job nightly done in 41m 32s'
	].join('\n');

	const diskReport = [
		'Filesystem      Size  Used Avail Use% Mounted on',
		'/dev/nvme0n1p2  915G  611G  258G  71% /',
		'/dev/nvme1n1p1  1.8T  1.2T  540G  70% /var/lib/postgresql',
		'tmpfs            32G  1.1M   32G   1% /run',
		'',
		'Size  Path',
		'402G  /var/lib/postgresql/16/main/base',
		' 96G  /var/lib/postgresql/16/main/pg_wal',
		' 41G  /var/cache/builds',
		' 12G  /var/log/journal',
		'4.1G  /var/log/backup',
		'2.3G  /home/deploy/releases',
		'',
		'Largest files changed in the last day:',
		'8.0G  /var/lib/postgresql/16/main/base/16384/2613.4',
		'1.0G  /var/lib/postgresql/16/main/pg_wal/000000010000004A00000031',
		'1.0G  /var/lib/postgresql/16/main/pg_wal/000000010000004A00000032',
		'640M  /var/log/journal/system@0006.journal',
		'512M  /var/cache/builds/web/node_modules.tar',
		'',
		'Snapshots kept: 7 daily, 4 weekly, 6 monthly',
		'Oldest snapshot: 2026-06-01 02:00',
		'Newest snapshot: 2026-11-30 02:35',
		'Space used by snapshots: 1.4T'
	].join('\n');
</script>

<Example title="CodeBlock collapsed to 12 lines">
	<div class="column">
		<CodeBlock code={retry} language="ts" collapse={12} />
	</div>
</Example>

<Example title="CodeBlock with collapse, short code">
	<div class="column">
		<CodeBlock code={rotate} language="sh" collapse={20} />
	</div>
</Example>

<Example title="CodeBlock collapsed, wrapped">
	<div class="column">
		<CodeBlock code={jobLog} language="log" wrap collapse={6} />
	</div>
</Example>

<Example title="CodeBlock collapsed, without a language">
	<div class="column">
		<CodeBlock code={diskReport} collapse={8} />
	</div>
</Example>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
		max-inline-size: 42rem;
	}
</style>
