<script lang="ts">
	import {
		Button,
		Config,
		CountAnchor,
		CountBadge,
		CountDot,
		Icon,
		Sidebar,
		formatCount
	} from '#lib';
	import { iconActivity, iconAlert, iconHome, iconInbox, iconRuns } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const tones = ['neutral', 'strong', 'info', 'warning', 'danger'] as const;
	const dotTones = ['neutral', 'info', 'warning', 'danger'] as const;
	const counts = [3, 42, 140];

	let open = $state(false);
</script>

{#snippet counted()}
	<div class="column">
		{#each tones as tone (tone)}
			<p class="line">
				<span>{tone}</span>
				<span>Unread <CountBadge {tone} count={1} /></span>
				<span>Unread <CountBadge {tone} count={12} /></span>
				<span>Unread <CountBadge {tone} count={140} /></span>
				<span>Unread <CountBadge {tone} count={10} max={9} /></span>
			</p>
		{/each}
	</div>
{/snippet}

{#snippet overIcons()}
	<div class="column">
		<div class="line">
			{#each counts as n (n)}
				<CountAnchor>
					<Button variant="ghost" icon={iconInbox} aria-label={`Inbox, ${n} unread`} />
					{#snippet mark()}<CountBadge count={n} />{/snippet}
				</CountAnchor>
			{/each}
			<CountAnchor>
				<Button variant="ghost" icon={iconInbox} aria-label="Inbox, new messages" />
				{#snippet mark()}<CountDot />{/snippet}
			</CountAnchor>
			<CountAnchor>
				<Icon icon={iconActivity} />
				{#snippet mark()}<CountDot />{/snippet}
			</CountAnchor>
		</div>
		{#each tones as tone (tone)}
			<div class="line">
				{#each counts as n (n)}
					<CountAnchor>
						<Button variant="ghost" icon={iconInbox} aria-label={`Inbox, ${n} unread`} />
						{#snippet mark()}<CountBadge {tone} count={n} />{/snippet}
					</CountAnchor>
				{/each}
			</div>
		{/each}
	</div>
{/snippet}

<ComponentPage
	name="CountBadge"
	imports={['CountAnchor', 'CountBadge', 'CountDot']}
	doc="count-badge"
>
	<Example title="Counts">
		{@render counted()}
	</Example>

	<Example title="Dots">
		<div class="column">
			{#each dotTones as tone (tone)}
				<p class="line">Fix the tooltip gap <CountDot {tone} /></p>
			{/each}
		</div>
	</Example>

	<Example title="Over icons">
		{@render overIcons()}
	</Example>

	<Example title="In a sidebar">
		<div class="frame">
			<Sidebar.Root bind:open shortcut={false} breakpoint="0px">
				<Sidebar.Panel label="Workspace">
					<Sidebar.Content>
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button icon={iconRuns}>
									Runs
									{#snippet badge()}{formatCount(140, 'en')}{/snippet}
									{#snippet indicator()}<CountBadge count={140} max={9} />{/snippet}
								</Sidebar.Button>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button icon={iconInbox} active>
									Inbox
									{#snippet badge()}{formatCount(3, 'en')}{/snippet}
									{#snippet indicator()}<CountDot />{/snippet}
								</Sidebar.Button>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button icon={iconAlert}>
									Alerts
									{#snippet badge()}{formatCount(2, 'en')}{/snippet}
									{#snippet indicator()}<CountBadge tone="danger" count={2} max={9} />{/snippet}
								</Sidebar.Button>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button icon={iconHome}>Overview</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Content>
				</Sidebar.Panel>
				<Sidebar.Inset>
					<div class="bar"><Sidebar.Trigger /></div>
				</Sidebar.Inset>
			</Sidebar.Root>
		</div>
	</Example>

	<Example title="Locales">
		<div class="column">
			<Config locale="de">{@render counted()}</Config>
			<Config locale="ar">{@render counted()}</Config>
		</div>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl">
			<div dir="rtl">{@render overIcons()}</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-3);
	}

	/* A dot reaches half its 6px past the end of the icon it marks, which can end the row. */
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2) var(--palta-space-4);
		margin: 0;
		padding-inline-end: 3px;
	}

	.frame {
		inline-size: 100%;
		block-size: 16rem;
		overflow: hidden;
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	.bar {
		padding: var(--palta-space-2);
	}
</style>
