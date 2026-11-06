<!--
`view` picks what renders, in `dir` and `locale`:
- `sizes`: an Avatar named `name` at every size.
- `group`: an `AvatarGroup` of `size`, `variant` and `more` around an Avatar for each of `people`.
  The box around it sets `--palta-avatar-ring` to `ring` when given.
- `outside`: the Avatars of `people` with no group.
- `presence`: a `CountAnchor` around an Avatar of `size` and `shape`, marked with a `CountDot` or
  a `CountBadge` of 3.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Avatar, AvatarGroup, Config, CountAnchor, CountBadge, CountDot } from '../../index.js';
	import type { Direction } from '../../config/context.js';

	type AvatarProps = ComponentProps<typeof Avatar>;
	type GroupProps = ComponentProps<typeof AvatarGroup>;

	let {
		view,
		dir = 'ltr',
		locale,
		name = 'Ana Morales',
		people = [],
		size,
		variant,
		shape,
		more,
		ring,
		mark = 'dot'
	}: {
		view: 'sizes' | 'group' | 'outside' | 'presence';
		dir?: Direction;
		locale?: string;
		name?: string;
		people?: AvatarProps[];
		size?: AvatarProps['size'];
		variant?: GroupProps['variant'];
		shape?: AvatarProps['shape'];
		more?: number;
		ring?: string;
		mark?: 'dot' | 'count';
	} = $props();

	const sizes = ['xs', 'sm', 'md', 'lg'] as const;
</script>

{#snippet dot()}<CountDot />{/snippet}
{#snippet count()}<CountBadge count={3} />{/snippet}

<Config {locale} {dir}>
	<div {dir} style:padding="24px" style:--palta-avatar-ring={ring}>
		{#if view === 'sizes'}
			{#each sizes as each (each)}
				<Avatar {name} size={each} />
			{/each}
		{:else if view === 'group'}
			<AvatarGroup {size} {variant} {more} aria-label="Participants">
				{#each people as person, index (index)}
					<Avatar {...person} />
				{/each}
			</AvatarGroup>
		{:else if view === 'outside'}
			{#each people as person, index (index)}
				<Avatar {...person} />
			{/each}
		{:else}
			<CountAnchor mark={mark === 'dot' ? dot : count}>
				<Avatar {name} {size} {shape} />
			</CountAnchor>
		{/if}
	</div>
</Config>
