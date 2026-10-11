<!-- An answer in markdown, as a renderer outputs it, in a column of a given width. -->
<script lang="ts">
	import CodeBlock from '../code-block/CodeBlock.svelte';
	import Prose from './Prose.svelte';
	import type { ProseSize } from './types.js';

	let { theme, size, width = 360 }: { theme?: string; size?: ProseSize; width?: number } = $props();

	const longUrl = `https://example.com/builds/${'0123456789abcdef'.repeat(6)}/logs`;
	const image = `data:image/svg+xml,${encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400"><rect width="1600" height="400" fill="gray"/></svg>'
	)}`;
</script>

<div
	data-theme={theme}
	data-testid="column"
	style:inline-size={`${width}px`}
	style="padding: 16px; background-color: var(--palta-color-surface-canvas)"
>
	<Prose {size} data-testid="prose">
		<h1>Release status</h1>
		<p>
			The build passed on <strong>3 of 4</strong> runners. Run <code>bun run build</code> again
			after the cache clears, or read the <a href="https://example.com/runbook">release runbook</a>.
		</p>
		<h2>Failed runner</h2>
		<p>Full log: <a href={longUrl} data-testid="long-url">{longUrl}</a></p>
		<ul>
			<li>
				Cache misses
				<ul>
					<li>Dependency layer</li>
					<li>Test fixtures</li>
				</ul>
			</li>
			<li>Disk at 91% on the runner</li>
		</ul>
		<ol>
			<li>Clear the cache</li>
			<li>Rerun the build</li>
		</ol>
		<blockquote><p>Runners share one cache volume per region.</p></blockquote>
		<table data-testid="table">
			<thead>
				<tr>
					<th>Runner</th>
					<th>Commit</th>
					<th align="right">Duration</th>
					<th>Artifact</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<td>runner-eu-west-1</td>
					<td>4f9a2c81d03be7a5</td>
					<td align="right">12.4 s</td>
					<td>build-4f9a2c81d03be7a5-linux-x64.tar.gz</td>
				</tr>
				<tr>
					<td>runner-us-east-2</td>
					<td>4f9a2c81d03be7a5</td>
					<td align="right">118.0 s</td>
					<td>build-4f9a2c81d03be7a5-linux-arm64.tar.gz</td>
				</tr>
			</tbody>
		</table>
		<pre data-testid="bare-pre"><code>bun run build --filter '*'</code></pre>
		<CodeBlock code="bun install" language="sh" />
		<hr />
		<img src={image} alt="Build duration per runner" data-testid="image" />
	</Prose>
</div>
