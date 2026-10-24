<script lang="ts">
	import { Config, Meter } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import Jobs from './Jobs.svelte';
	import Smooth from './Smooth.svelte';
	import Usage from './Usage.svelte';

	const small = [
		{ label: 'Empty', value: 0, text: '0%' },
		{ label: 'Almost empty', value: 0.2, text: '0.2%' },
		{ label: 'Half', value: 50, text: '50%' },
		{ label: 'Full', value: 100, text: '100%' },
		{
			label: 'Over',
			value: 612,
			max: 500,
			text: '$612 of $500, over the limit',
			tone: 'danger' as const
		}
	];

	const sessions = [
		{ title: 'Fix the flaky upload test', context: 82 },
		{ title: 'Migrate the billing tables to the new schema', context: 46 },
		{ title: 'Review the release notes', context: 9 },
		{ title: 'Profile the scroll handler on long transcripts', context: 64 },
		{ title: 'Draft the onboarding email', context: 0 }
	];
</script>

<ComponentPage name="Meter" imports={['Meter', 'Progress']}>
	<Example title="Usage">
		<Usage />
	</Example>

	<Example title="Small and over">
		<Usage rows={small} />
	</Example>

	<Example title="In a list">
		<ul class="sessions">
			{#each sessions as session (session.title)}
				<li>
					<div class="head">
						<span class="title">{session.title}</span>
						<span class="value"><bdi>{session.context}%</bdi></span>
					</div>
					<Meter label="Context" value={session.context} />
				</li>
			{/each}
		</ul>
	</Example>

	<Example title="Progress">
		<Jobs />
	</Example>

	<Example title="Smooth">
		<Smooth />
	</Example>

	<Example title="Reduced motion">
		<div class="rm" data-rm>
			<Jobs />
			<Smooth />
		</div>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl">
			<div class="rtl" dir="rtl">
				<Usage />
				<Jobs />
			</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.value {
		flex: none;
		color: var(--palta-color-content-secondary);
	}

	.sessions {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 24rem);
		margin: 0;
		padding: 0;
		list-style: none;
		--palta-meter-thickness: 2px;
	}

	.sessions li {
		display: grid;
		gap: var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.head {
		display: flex;
		gap: var(--palta-space-3);
		justify-content: space-between;
	}

	.title {
		min-inline-size: 0;
		overflow: hidden;
		color: var(--palta-color-content-primary);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rm {
		display: grid;
		gap: var(--palta-space-8);
		inline-size: min(100%, 36rem);
	}

	.rtl {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-8);
		inline-size: min(100%, 36rem);
	}
</style>
