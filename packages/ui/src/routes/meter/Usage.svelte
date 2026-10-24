<script lang="ts">
	import { Meter } from '#lib';

	interface Row {
		label: string;
		value: number;
		max?: number;
		text: string;
		tone?: 'neutral' | 'warning' | 'danger';
		smooth?: boolean;
	}

	let {
		rows = [
			{ label: 'Context', value: 38_400, max: 160_000, text: '38,400 of 160,000 tokens' },
			{ label: 'Five-hour window', value: 38, text: '38%' },
			{ label: 'Weekly limit', value: 62, text: '62%' },
			{
				label: 'Spend this month',
				value: 412,
				max: 500,
				text: '$412 of $500, near the limit',
				tone: 'warning'
			},
			{ label: 'Storage', value: 100, text: 'Limit reached', tone: 'danger' }
		]
	}: { rows?: Row[] } = $props();

	const id = $props.id();
</script>

<div class="frame">
	<div class="usage">
		{#each rows as row, index (row.label)}
			<div class="row">
				<span class="label" id="{id}-{index}">{row.label}</span>
				<Meter
					aria-labelledby="{id}-{index}"
					value={row.value}
					max={row.max}
					valueText={row.text}
					tone={row.tone}
					smooth={row.smooth}
				/>
				<span class="value"><bdi>{row.text}</bdi></span>
			</div>
		{/each}
	</div>
</div>

<style>
	.frame {
		container-type: inline-size;
		inline-size: min(100%, 36rem);
	}

	/* Wide: one grid, label | bar | value, so the columns line up across rows. */
	.usage {
		display: grid;
		grid-template-columns: auto minmax(4rem, 1fr) auto;
		align-items: center;
		gap: var(--palta-space-2) var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.row {
		display: contents;
	}

	.label {
		color: var(--palta-color-content-primary);
	}

	.value {
		color: var(--palta-color-content-secondary);
		text-align: end;
	}

	/* Narrow: label and value share a line and the bar runs the full width under them. */
	@container (inline-size < 30rem) {
		.usage {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--palta-space-4);
		}

		.row {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			gap: var(--palta-space-2) var(--palta-space-3);
		}

		.row > :global([data-slot='meter']) {
			grid-row: 2;
			grid-column: 1 / -1;
		}
	}
</style>
