<script lang="ts">
	import { Button, Card, Field, RadioGroup, Tooltip } from '#lib';
	import {
		iconAlignCenter,
		iconAlignEnd,
		iconKanban,
		iconList,
		iconTable,
		iconText
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const id = $props.id();

	const efforts = [
		{ value: 'low', label: 'Low', description: 'Fewer steps per run. Answers come back fastest.' },
		{ value: 'medium', label: 'Medium', description: 'A balance of time and depth.' },
		{
			value: 'high',
			label: 'High',
			description: 'Checks its own work before answering. Runs take several minutes.'
		}
	];
	let effort = $state('medium');

	const intervals = [
		{ value: '1m', label: '1 min' },
		{ value: '5m', label: '5 min' },
		{ value: '15m', label: '15 min' },
		{ value: '1h', label: '1 hour' }
	];
	let interval = $state('5m');

	const machines = [
		{ value: 'general', label: 'General, 2 vCPU and 8 GB' },
		{ value: 'memory', label: 'Memory, 2 vCPU and 16 GB' },
		{ value: 'gpu', label: 'GPU, 8 vCPU and 1 GPU', disabled: true }
	];

	let submitted = $state('');
	let submittedEffort = $state('');

	const encode = (form: HTMLFormElement) =>
		[...new FormData(form)].map(([key, value]) => `${key}=${String(value)}`).join('&');

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		submitted = encode(event.currentTarget as HTMLFormElement);
	}

	const layouts = [
		{ value: 'list', label: 'List', icon: iconList },
		{ value: 'board', label: 'Board', icon: iconKanban },
		{ value: 'table', label: 'Table', icon: iconTable }
	];

	const alignments = [
		{ value: 'start', label: 'Align start', icon: iconText },
		{ value: 'center', label: 'Center', icon: iconAlignCenter },
		{ value: 'end', label: 'Align end', icon: iconAlignEnd }
	];

	let defaultEffort: string | undefined = $state();

	const storageTypes = [
		{ value: 'ssd', label: 'SSD', description: 'Fast reads and writes for databases.' },
		{ value: 'hdd', label: 'HDD', description: 'Large volumes at a lower price.' },
		{ value: 'archive', label: 'Archive', description: 'Kept for years and restored within hours.' }
	];
	let storage = $state('ssd');

	const sources = [
		{ value: 'branch', label: 'Branch', description: 'Deploys every push to the branch.' },
		{ value: 'tag', label: 'Tag', description: 'Deploys each new release tag.' }
	];

	const charts = [
		{ value: 'line', label: 'Line', description: 'Change over time.' },
		{ value: 'bar', label: 'Bar', description: 'Compare amounts across groups.' },
		{ value: 'area', label: 'Area', description: 'Totals over time, stacked.' },
		{ value: 'scatter', label: 'Scatter', description: 'How two measures relate.' },
		{ value: 'pie', label: 'Pie', description: 'Parts of one whole.' }
	];

	const schedules = [
		{ value: 'hourly', label: 'Hourly', description: 'Runs at the start of every hour.' },
		{ value: 'daily', label: 'Daily', description: 'Runs once a day at midnight.' },
		{ value: 'weekly', label: 'Weekly', description: 'Runs every Monday.' }
	];

	const logRetention = [
		{ value: '30d', label: '30 days', description: 'Older logs are deleted.' },
		{ value: 'forever', label: 'Until deleted', description: 'Logs stay until you delete them.' }
	];
	let retention: string | undefined = $state();
</script>

<ComponentPage name="RadioGroup" imports={['Field', 'RadioGroup']} doc="radio-group">
	<Example title="With descriptions">
		<div class="column">
			<Field label="Effort">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} bind:value={effort} name="effort">
						{#each efforts as item (item.value)}
							<div class="option">
								<RadioGroup.Item
									value={item.value}
									id={`${id}-${item.value}`}
									aria-describedby={`${id}-${item.value}-description`}
								/>
								<label for={`${id}-${item.value}`}>{item.label}</label>
								<p id={`${id}-${item.value}-description`}>{item.description}</p>
							</div>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Horizontal">
		<div class="column">
			<Field label="Check every">
				{#snippet child({ props })}
					<RadioGroup.Root
						{...props}
						bind:value={interval}
						name="interval"
						orientation="horizontal"
					>
						{#each intervals as item (item.value)}
							<RadioGroup.Item value={item.value}>{item.label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Machine type" description="Your plan has no GPU quota.">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} value="general" name="machine">
						{#each machines as item (item.value)}
							<RadioGroup.Item value={item.value} disabled={item.disabled}>
								{item.label}
							</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
			<Field label="Region" description="Set when the project was created.">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} value="eu" name="region" disabled>
						<RadioGroup.Item value="eu">Europe</RadioGroup.Item>
						<RadioGroup.Item value="us">United States</RadioGroup.Item>
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Form">
		<form class="column" {onsubmit} onreset={() => (submitted = '')}>
			<Card.Root>
				<Card.Section>
					<div class="fields">
						<Field label="Backups" required>
							{#snippet child({ props })}
								<RadioGroup.Root {...props} name="backups">
									<RadioGroup.Item value="daily">Daily</RadioGroup.Item>
									<RadioGroup.Item value="weekly">Weekly</RadioGroup.Item>
									<RadioGroup.Item value="off">Off</RadioGroup.Item>
								</RadioGroup.Root>
							{/snippet}
						</Field>
						<Field label="Keep backups for">
							{#snippet child({ props })}
								<RadioGroup.Root {...props} value="30d" name="retention" orientation="horizontal">
									<RadioGroup.Item value="7d">7 days</RadioGroup.Item>
									<RadioGroup.Item value="30d">30 days</RadioGroup.Item>
									<RadioGroup.Item value="1y">1 year</RadioGroup.Item>
								</RadioGroup.Root>
							{/snippet}
						</Field>
					</div>
				</Card.Section>
				<Card.Footer>
					<Button size="sm" type="reset">Reset</Button>
					<Button size="sm" type="submit" variant="primary">Save</Button>
				</Card.Footer>
			</Card.Root>
			<p class="status" role="status">
				{#if submitted}Submitted <code>{submitted}</code>{/if}
			</p>
		</form>
	</Example>

	<Example title="Segmented">
		<RadioGroup.Root
			variant="segmented"
			size="sm"
			value="medium"
			name="reasoning"
			aria-label="Reasoning effort"
		>
			<RadioGroup.Item value="low">Low</RadioGroup.Item>
			<RadioGroup.Item value="medium">Medium</RadioGroup.Item>
			<RadioGroup.Item value="high">High</RadioGroup.Item>
		</RadioGroup.Root>
	</Example>

	<Example title="Segmented with icons">
		<RadioGroup.Root variant="segmented" value="list" name="layout" aria-label="Layout">
			{#each layouts as { value, label, icon } (value)}
				<RadioGroup.Item {value} {icon}>{label}</RadioGroup.Item>
			{/each}
		</RadioGroup.Root>
	</Example>

	<Example title="Segmented icon-only with tooltips">
		<RadioGroup.Root variant="segmented" value="start" name="alignment" aria-label="Alignment">
			{#each alignments as { value, label, icon } (value)}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<RadioGroup.Item {...props} {value} {icon} aria-label={label} />
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content>{label}</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</RadioGroup.Root>
	</Example>

	<Example title="Segmented sizes next to buttons">
		<div class="column">
			{#each ['sm', 'md'] as const as size (size)}
				<div class="row">
					<RadioGroup.Root
						variant="segmented"
						{size}
						value="comfortable"
						name={`density-${size}`}
						aria-label={`Density, ${size}`}
					>
						<RadioGroup.Item value="compact">Compact</RadioGroup.Item>
						<RadioGroup.Item value="comfortable">Comfortable</RadioGroup.Item>
					</RadioGroup.Root>
					<Button {size}>Export</Button>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Segmented in a form">
		<form
			class="column"
			onsubmit={(event) => {
				event.preventDefault();
				submittedEffort = encode(event.currentTarget);
			}}
			onreset={() => (submittedEffort = '')}
		>
			<Card.Root>
				<Card.Section>
					<Field
						label="Default effort"
						required
						error={defaultEffort ? undefined : 'Pick the effort new runs start with.'}
					>
						{#snippet child({ props })}
							<RadioGroup.Root
								{...props}
								variant="segmented"
								bind:value={defaultEffort}
								name="default-effort"
							>
								<RadioGroup.Item value="low">Low</RadioGroup.Item>
								<RadioGroup.Item value="medium">Medium</RadioGroup.Item>
								<RadioGroup.Item value="high">High</RadioGroup.Item>
							</RadioGroup.Root>
						{/snippet}
					</Field>
				</Card.Section>
				<Card.Footer>
					<Button size="sm" type="reset">Reset</Button>
					<Button size="sm" type="submit" variant="primary">Save</Button>
				</Card.Footer>
			</Card.Root>
			<p class="status" role="status">
				{#if submittedEffort}Submitted <code>{submittedEffort}</code>{/if}
			</p>
		</form>
	</Example>

	<Example title="Segmented with a disabled item">
		<Field label="Runner" description="Windows runners need a paid plan.">
			{#snippet child({ props })}
				<RadioGroup.Root {...props} variant="segmented" value="linux" name="runner">
					<RadioGroup.Item value="linux">Linux</RadioGroup.Item>
					<RadioGroup.Item value="macos">macOS</RadioGroup.Item>
					<RadioGroup.Item value="windows" disabled>Windows</RadioGroup.Item>
				</RadioGroup.Root>
			{/snippet}
		</Field>
	</Example>

	<Example title="Segmented, narrow">
		<div class="narrow">
			<RadioGroup.Root
				variant="segmented"
				size="sm"
				value="30d"
				name="retention-narrow"
				aria-label="Retention"
			>
				<RadioGroup.Item value="7d">Keep for 7 days</RadioGroup.Item>
				<RadioGroup.Item value="30d">Keep for 30 days</RadioGroup.Item>
				<RadioGroup.Item value="forever">Keep until deleted</RadioGroup.Item>
			</RadioGroup.Root>
		</div>
	</Example>

	<Example title="Segmented, vertical">
		<Field label="Health">
			{#snippet child({ props })}
				<RadioGroup.Root
					{...props}
					variant="segmented"
					size="sm"
					orientation="vertical"
					value="healthy"
					name="health"
				>
					<RadioGroup.Item value="healthy">Healthy</RadioGroup.Item>
					<RadioGroup.Item value="degraded">Degraded</RadioGroup.Item>
					<RadioGroup.Item value="down">Down</RadioGroup.Item>
					<RadioGroup.Item value="paused">Paused</RadioGroup.Item>
				</RadioGroup.Root>
			{/snippet}
		</Field>
	</Example>

	<Example title="Segmented, right to left">
		<div dir="rtl">
			<RadioGroup.Root
				variant="segmented"
				size="sm"
				value="low"
				name="reasoning-rtl"
				aria-label="Reasoning effort, right to left"
			>
				<RadioGroup.Item value="low">Low</RadioGroup.Item>
				<RadioGroup.Item value="medium">Medium</RadioGroup.Item>
				<RadioGroup.Item value="high">High</RadioGroup.Item>
			</RadioGroup.Root>
		</div>
	</Example>

	<Example title="Cards">
		<div class="cards">
			<Field label="Storage">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} variant="card" columns={3} bind:value={storage}>
						{#each storageTypes as { value, label, description } (value)}
							<RadioGroup.Item {value} {description}>{label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Cards in two columns">
		<div class="cards">
			<Field label="Deploy from">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} variant="card" columns={2} value="branch">
						{#each sources as { value, label, description } (value)}
							<RadioGroup.Item {value} {description}>{label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Cards that wrap">
		<div class="cards">
			<Field label="Chart type">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} variant="card" columns={3} value="line">
						{#each charts as { value, label, description } (value)}
							<RadioGroup.Item {value} {description}>{label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Cards, disabled">
		<div class="cards">
			<Field label="Schedule">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} variant="card" columns={3} value="daily" disabled>
						{#each schedules as { value, label, description } (value)}
							<RadioGroup.Item {value} {description}>{label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Cards, invalid">
		<div class="cards">
			<Field
				label="Keep logs for"
				required
				error={retention ? undefined : 'Pick how long to keep logs.'}
			>
				{#snippet child({ props })}
					<RadioGroup.Root {...props} variant="card" columns={2} bind:value={retention}>
						{#each logRetention as { value, label, description } (value)}
							<RadioGroup.Item {value} {description}>{label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 22rem);
	}

	.fields {
		display: grid;
		gap: var(--palta-space-4);
	}

	/* A radio before its label, with the description under the label. */
	.option {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		column-gap: var(--palta-space-2);
	}

	.option > :global(.palta-radio) {
		margin-block-start: calc((var(--palta-leading-small) - var(--palta-icon-md)) / 2);
	}

	.option > label {
		color: var(--palta-color-content-primary);
		cursor: pointer;
	}

	.option > p {
		grid-column: 2;
		margin: 0;
		color: var(--palta-color-content-tertiary);
	}

	.cards {
		inline-size: min(100%, 40rem);
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--palta-space-3);
		min-inline-size: 0;
	}

	.narrow {
		inline-size: 220px;
		max-inline-size: 100%;
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	code {
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}
</style>
