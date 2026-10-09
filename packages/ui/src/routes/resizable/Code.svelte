<!--
@component
The source of `deploy.ts` with line numbers, filling its panel.
-->
<script lang="ts">
	import { ScrollArea } from '#lib';

	const source = [
		"import { deploy } from './deploy';",
		'',
		'export async function rollout(hosts: string[]) {',
		'\tfor (const host of hosts) {',
		'\t\tawait deploy(host, { image: "web:4.18.2" });',
		'\t\tawait waitForHealth(host);',
		'\t}',
		'}'
	].map((text, index) => ({ number: index + 1, text }));
</script>

<div class="code">
	<ScrollArea orientation="both" label="deploy.ts">
		<ol class="lines">
			{#each source as line (line.number)}
				<li>
					<span class="line-number" aria-hidden="true">{line.number}</span><code>{line.text}</code>
				</li>
			{/each}
		</ol>
	</ScrollArea>
</div>

<style>
	.code {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		min-block-size: 0;
	}

	.code > :global(.palta-scroll-area) {
		flex: 1 1 auto;
	}

	.lines {
		margin: 0;
		padding: var(--palta-space-3) 0;
		list-style: none;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.lines li {
		display: flex;
		gap: var(--palta-space-4);
		padding-inline-end: var(--palta-space-4);
		white-space: pre;
		tab-size: 2;
	}

	.lines .line-number {
		flex: none;
		inline-size: 3ch;
		color: var(--palta-color-content-tertiary);
		text-align: end;
		font-family: var(--palta-font-mono);
		font-variant-numeric: tabular-nums;
	}
</style>
