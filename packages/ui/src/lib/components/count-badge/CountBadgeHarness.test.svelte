<!--
`view` picks what renders after a Start field:
- `count`: one `CountBadge` of `count` and `max` in a `host` box, in `locale`.
- `names`: an icon button in an anchor with a count, a button named by its text that holds an
  anchored icon with a count, and an icon button in an anchor with a dot.
- `place`: an anchor around a 16px icon, with a count of `count`, a dot, or no mark, in `dir`.
- `examples`: every gallery example, with the sidebar `open` or collapsed.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { iconActivity, iconInbox, iconRuns } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import * as Sidebar from '../sidebar/index.js';
	import CountAnchor from './CountAnchor.svelte';
	import CountBadge from './CountBadge.svelte';
	import CountDot from './CountDot.svelte';

	let {
		view,
		theme,
		dir = 'ltr',
		locale,
		count = 3,
		max,
		mark = 'count',
		open = true
	}: {
		view: 'count' | 'names' | 'place' | 'examples';
		theme?: string;
		dir?: Direction;
		locale?: string;
		count?: number;
		max?: number;
		mark?: 'count' | 'dot' | 'none';
		open?: boolean;
	} = $props();

	const tones = ['neutral', 'strong', 'info', 'warning', 'danger'] as const;
	const dotTones = ['neutral', 'info', 'warning', 'danger'] as const;
	const counts = [3, 42, 140];
</script>

{#snippet countMark()}<CountBadge {count} {max} />{/snippet}
{#snippet dotMark()}<CountDot />{/snippet}

{#snippet inlineCounts()}
	{#each tones as tone (tone)}
		<p>
			Unread <CountBadge {tone} count={1} />
			Unread <CountBadge {tone} count={12} />
			Unread <CountBadge {tone} count={140} />
			Unread <CountBadge {tone} count={10} max={9} />
		</p>
	{/each}
{/snippet}

{#snippet overIcons()}
	<div>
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
	</div>
	{#each tones as tone (tone)}
		<div>
			{#each counts as n (n)}
				<CountAnchor>
					<Button variant="ghost" icon={iconInbox} aria-label={`Inbox, ${n} unread`} />
					{#snippet mark()}<CountBadge {tone} count={n} />{/snippet}
				</CountAnchor>
			{/each}
		</div>
	{/each}
	<CountAnchor>
		<Icon icon={iconActivity} />
		{#snippet mark()}<CountDot />{/snippet}
	</CountAnchor>
{/snippet}

<input aria-label="Start" />

<Config {locale} {dir}>
	<div data-theme={theme} {dir} data-rm="" style="padding: 24px">
		{#if view === 'count'}
			<div data-testid="host"><CountBadge {count} {max} /></div>
		{:else if view === 'names'}
			<CountAnchor>
				<Button variant="ghost" icon={iconInbox} aria-label="Inbox, 3 unread" />
				{#snippet mark()}<CountBadge count={3} />{/snippet}
			</CountAnchor>
			<button type="button" data-testid="runs">
				<CountAnchor>
					<Icon icon={iconRuns} />
					{#snippet mark()}<CountBadge count={3} />{/snippet}
				</CountAnchor>
				Runs
			</button>
			<CountAnchor>
				<Button variant="ghost" icon={iconInbox} aria-label="Inbox, new messages" />
				{#snippet mark()}<CountDot />{/snippet}
			</CountAnchor>
		{:else if view === 'place'}
			<CountAnchor mark={mark === 'count' ? countMark : mark === 'dot' ? dotMark : undefined}>
				<Icon icon={iconInbox} data-testid="child" style="inline-size: 16px; block-size: 16px" />
			</CountAnchor>
		{:else}
			<section>
				<h2>Counts</h2>
				{@render inlineCounts()}
			</section>
			<section>
				<h2>Dots</h2>
				{#each dotTones as tone (tone)}
					<p>Fix the tooltip gap <CountDot {tone} /></p>
				{/each}
			</section>
			<section>
				<h2>Over icons</h2>
				{@render overIcons()}
			</section>
			<section>
				<h2>In a sidebar</h2>
				<Sidebar.Root {open} breakpoint="0px" style="block-size: 240px">
					<Sidebar.Panel>
						<Sidebar.Content>
							<Sidebar.Menu>
								<Sidebar.Item>
									<Sidebar.Button href="#runs" icon={iconRuns}>
										Runs
										{#snippet badge()}{formatCount(140, 'en')}{/snippet}
										{#snippet indicator()}<CountBadge count={140} max={9} />{/snippet}
									</Sidebar.Button>
								</Sidebar.Item>
								<Sidebar.Item>
									<Sidebar.Button href="#inbox" icon={iconInbox} active>
										Inbox
										{#snippet badge()}{formatCount(3, 'en')}{/snippet}
										{#snippet indicator()}<CountDot />{/snippet}
									</Sidebar.Button>
								</Sidebar.Item>
							</Sidebar.Menu>
						</Sidebar.Content>
					</Sidebar.Panel>
					<Sidebar.Inset><Sidebar.Trigger /></Sidebar.Inset>
				</Sidebar.Root>
			</section>
			<section>
				<h2>Locales</h2>
				<Config locale="de">{@render inlineCounts()}</Config>
				<Config locale="ar">{@render inlineCounts()}</Config>
			</section>
			<section>
				<h2>Right to left</h2>
				<Config dir="rtl">
					<div dir="rtl">{@render overIcons()}</div>
				</Config>
			</section>
		{/if}
	</div>
</Config>
