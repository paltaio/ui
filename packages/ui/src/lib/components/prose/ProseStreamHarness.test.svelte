<!--
The column always shows its scrollbar, so its width stays the same when the answer grows past
its height, and no table or pre resizes while text streams in.
-->
<script lang="ts">
	import CodeBlock from '../code-block/CodeBlock.svelte';
	import Prose from './Prose.svelte';

	let { sections = 1 }: { sections?: number } = $props();

	const longLine = `curl https://example.com/${'segment/'.repeat(12)}`;
	const columns = Array.from({ length: 8 }, (_, i) => `Column ${i + 1}`);
</script>

<div
	data-testid="column"
	style="inline-size: 360px; block-size: 400px; overflow-y: scroll; padding: 16px"
>
	<Prose data-testid="prose">
		{#each { length: sections }, index (index)}
			<p>Section {index + 1} of the answer.</p>
			<table data-testid="wide-table">
				<tbody>
					<tr>
						{#each columns as column (column)}<td>{column}</td>{/each}
					</tr>
				</tbody>
			</table>
			<table data-testid="narrow-table">
				<tbody><tr><td>One</td></tr></tbody>
			</table>
			<pre data-testid="long-pre"><code>{longLine}</code></pre>
			<pre data-testid="short-pre"><code>ls</code></pre>
			<CodeBlock code={longLine} language="sh" data-testid="long-code-block" />
			<CodeBlock code="ls" language="sh" data-testid="short-code-block" />
		{/each}
		<p data-testid="last">The answer goes on</p>
	</Prose>
</div>
