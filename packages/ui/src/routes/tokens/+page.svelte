<script lang="ts">
	import tokens from '@paltaio/ui-tokens/tokens.json';
	import { getAppearance } from '../appearance.js';
	import { groupTokens, type Entry } from './groups.js';

	const appearance: Readonly<Record<string, unknown>> = getAppearance();
	const permutation = $derived(
		tokens.permutations.find(({ input }) =>
			Object.entries(input).every(([name, context]) => appearance[name] === context)
		) ?? tokens.permutations[0]
	);
	const { groups, typeScale } = $derived(groupTokens(permutation.tokens));
	const cssVar = (name: string | undefined) => name && `var(${name})`;
	const metrics = (size: Entry, leading: Entry | null, tracking: Entry | null) =>
		[size.value, leading?.value].filter(Boolean).join(' / ') +
		(tracking ? `, tracking ${tracking.value}` : '');
</script>

<svelte:head>
	<title>Tokens - palta-ui</title>
</svelte:head>

<h1>Tokens</h1>
<p>
	Values for
	{Object.entries(permutation.input)
		.map(([name, context]) => `${name} ${context}`)
		.join(', ')}.
</p>

{#each groups as { title, entries } (title)}
	<section>
		<h2>{title}</h2>
		<ul>
			{#each entries as { path, name, type, value } (path)}
				<li>
					{#if type === 'color'}
						<span class="swatch" style:background-color={cssVar(name)}></span>
					{:else if type === 'shadow'}
						<span class="swatch raised" style:box-shadow={cssVar(name)}></span>
					{:else if type === 'dimension' && path.startsWith('radius.')}
						<span class="swatch" style:border-radius={cssVar(name)}></span>
					{:else if type === 'dimension'}
						<span class="bar" style:inline-size={cssVar(name)}></span>
					{:else if type === 'fontFamily'}
						<span style:font-family={cssVar(name)}>Aa</span>
					{:else if type === 'fontWeight'}
						<span style:font-weight={cssVar(name)}>Aa</span>
					{:else}
						<span></span>
					{/if}
					<code>{name}</code>
					<code class="value">{value}</code>
				</li>
			{/each}
		</ul>
	</section>
{/each}

<section>
	<h2>Type scale</h2>
	<ul class="type">
		{#each typeScale as { role, size, leading, tracking, family } (role)}
			<li>
				<span
					class="sample"
					style:font-size={cssVar(size.name)}
					style:line-height={cssVar(leading?.name)}
					style:letter-spacing={cssVar(tracking?.name)}
					style:font-family={cssVar(family?.name)}>Sphinx of black quartz, judge my vow</span
				>
				<code>{role}</code>
				<code class="value">{metrics(size, leading, tracking)}</code>
			</li>
		{/each}
	</ul>
</section>

<style>
	h1 {
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-display);
		line-height: var(--palta-leading-display);
		letter-spacing: var(--palta-tracking-display);
		font-weight: var(--palta-weight-strong);
	}

	p {
		margin-block-start: var(--palta-space-2);
		color: var(--palta-color-content-tertiary);
	}

	section {
		margin-block-start: var(--palta-space-8);
	}

	h2 {
		margin-block-end: var(--palta-space-2);
		font-size: var(--palta-text-title);
		line-height: var(--palta-leading-title);
		letter-spacing: var(--palta-tracking-title);
		font-weight: var(--palta-weight-medium);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		grid-template-columns: var(--palta-space-12) minmax(0, 1fr) minmax(0, 1fr);
		align-items: center;
		gap: var(--palta-space-4);
		min-block-size: var(--palta-row-h);
		padding-block: var(--palta-space-1);
		border-block-end: 1px solid var(--palta-color-border-subtle);
	}

	.type li {
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
	}

	code {
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}

	.value {
		color: var(--palta-color-content-secondary);
	}

	.swatch {
		inline-size: var(--palta-control-sm);
		block-size: var(--palta-control-sm);
		border: 1px solid var(--palta-color-border-default);
		border-radius: var(--palta-radius-sm);
	}

	.raised {
		border: 0;
		background-color: var(--palta-color-surface-card);
	}

	/* Measures wider than the column stop at its edge; the value column has the number. */
	.bar {
		max-inline-size: 100%;
		block-size: var(--palta-space-2);
		background-color: var(--palta-color-content-tertiary);
	}

	.sample {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/*
	 * A swatch shows its token, so forced colors leave it alone, with an outline that shows its box
	 * on any palette; a bar takes the text color.
	 */
	@media (forced-colors: active) {
		.swatch {
			forced-color-adjust: none;
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}

		.bar {
			background-color: CanvasText;
		}
	}
</style>
