<script lang="ts">
	import { asset } from '$app/paths';
	import {
		Avatar,
		AvatarGroup,
		Button,
		CountAnchor,
		CountDot,
		DropdownMenu,
		ListRow,
		type AvatarShape,
		type AvatarSize,
		type AvatarVariant
	} from '#lib';
	import { iconBot } from '#lib/icons/index.js';
	import type { IconData } from '#lib/icons/types.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	interface Who {
		name: string;
		src?: string;
		initials?: string;
		icon?: IconData;
	}

	/** Image data that fails to decode. */
	const broken = 'data:image/png,broken';

	const ana: Who = { name: 'Ana Morales', src: asset('avatar/ana.jpg') };
	const lukas: Who = { name: 'Lukas Becker', src: asset('avatar/lukas.jpg') };
	const sofia: Who = { name: 'Sofía Pereira', src: asset('avatar/sofia.jpg') };
	const marta: Who = { name: 'Marta Ruiz' };
	const guest: Who = { name: 'Guest', initials: '' };
	const missing: Who = { name: 'Lukas Becker', src: broken };
	const daemon: Who = { name: 'Sync daemon', src: asset('avatar/project.jpg') };
	const build: Who = { name: 'Build agent' };
	const review: Who = { name: 'Review agent', initials: '', icon: iconBot };
	const missingAgent: Who = { name: 'Build agent', src: broken };

	const sizes: AvatarSize[] = ['xs', 'sm', 'md', 'lg'];
	const variants: AvatarVariant[] = ['soft', 'outline'];
	const people = [ana, lukas, marta, sofia];

	const kinds: { label: string; circle: Who; square: Who }[] = [
		{ label: 'Image', circle: ana, square: daemon },
		{ label: 'Initials', circle: marta, square: build },
		{ label: 'Icon', circle: guest, square: review },
		{ label: 'Broken image', circle: missing, square: missingAgent }
	];

	const triggers: { who: Who; shape: AvatarShape }[] = [
		{ who: ana, shape: 'circle' },
		{ who: marta, shape: 'circle' },
		{ who: daemon, shape: 'square' }
	];
</script>

<ComponentPage name="Avatar" imports={['Avatar', 'AvatarGroup']}>
	{#each ['circle', 'square'] as const as shape (shape)}
		<Example title={shape === 'circle' ? 'Sizes, circle' : 'Sizes, square'} align="start">
			<div class="column">
				{#each kinds as kind (kind.label)}
					<div class="row">
						<span class="label">{kind.label}</span>
						<div class="line">
							{#each sizes as size (size)}
								<Avatar {...kind[shape]} {size} {shape} />
							{/each}
						</div>
					</div>
				{/each}
			</div>
		</Example>
	{/each}

	<Example title="Variants" align="start">
		<div class="variants">
			{#each variants as variant (variant)}
				<div class="column">
					<span class="label">{variant}</span>
					<div class="line">
						{#each [ana, sofia, marta, guest] as who (who.name)}
							<Avatar {...who} {variant} />
						{/each}
					</div>
					<div class="line">
						{#each [daemon, build, review] as who (who.name)}
							<Avatar {...who} shape="square" {variant} />
						{/each}
					</div>
					<AvatarGroup {variant} more={3} aria-label="Participants">
						{#each people as who (who.name)}<Avatar {...who} />{/each}
					</AvatarGroup>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="In a list row" align="start">
		<ul class="rows" role="list">
			{#each [ana, marta, sofia] as who (who.name)}
				<ListRow element="li" href="#members" title={who.name} meta="Member">
					{#snippet icon()}<Avatar {...who} size="sm" decorative />{/snippet}
				</ListRow>
			{/each}
			{#each [daemon, build] as who (who.name)}
				<ListRow element="li" href="#agents" title={who.name} meta="Agent">
					{#snippet icon()}<Avatar {...who} size="sm" shape="square" decorative />{/snippet}
				</ListRow>
			{/each}
		</ul>
	</Example>

	<Example title="Menu trigger">
		{#each triggers as trigger (trigger.who.name)}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" aria-label={trigger.who.name}>
							{#snippet icon()}
								<Avatar {...trigger.who} size="sm" shape={trigger.shape} decorative />
							{/snippet}
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Profile</DropdownMenu.Item>
					<DropdownMenu.Item>Settings</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item>Sign out</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/each}
	</Example>

	<Example title="Presence">
		<div class="line on-card">
			{#each sizes as size (size)}
				<CountAnchor>
					<Avatar {...ana} {size} />
					{#snippet mark()}<CountDot />{/snippet}
				</CountAnchor>
			{/each}
			<CountAnchor>
				<Avatar {...build} shape="square" />
				{#snippet mark()}<CountDot />{/snippet}
			</CountAnchor>
			<CountAnchor>
				<Avatar {...daemon} size="lg" shape="square" />
				{#snippet mark()}<CountDot tone="danger" />{/snippet}
			</CountAnchor>
		</div>
	</Example>

	<Example title="Groups" align="start">
		<div class="column">
			{#each sizes as size (size)}
				<div class="row">
					<span class="label">{size}</span>
					<div class="line">
						{#each [3, 123] as more (more)}
							<AvatarGroup {size} {more} aria-label="Participants">
								{#each people as who (who.name)}<Avatar {...who} />{/each}
							</AvatarGroup>
						{/each}
					</div>
				</div>
			{/each}
			<div class="row">
				<span class="label">square</span>
				<div class="line">
					<AvatarGroup more={3} aria-label="Agents">
						{#each [daemon, build, review] as who (who.name)}
							<Avatar {...who} shape="square" />
						{/each}
					</AvatarGroup>
				</div>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		align-content: start;
		gap: var(--palta-space-4);
	}

	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3) var(--palta-space-4);
	}

	.row {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr);
		align-items: center;
		gap: var(--palta-space-4);
	}

	.label {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	.variants {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-8) var(--palta-space-12);
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 1px;
		margin: 0;
		padding: 0;
		inline-size: min(100%, 24rem);
	}

	/* The rings around avatars and dots take the card's color. */
	.on-card {
		--palta-avatar-ring: var(--palta-color-surface-card);
		--palta-count-badge-ring: var(--palta-color-surface-card);
	}
</style>
