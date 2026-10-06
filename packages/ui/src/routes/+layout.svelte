<script lang="ts">
	import '#lib/styles/base.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { applyAppearance, modifiers, readAppearance } from '@palta/tokens/appearance';
	import prepaint from '@palta/tokens/prepaint.js?raw';
	import tokensSheet from '@palta/tokens/css/tokens.css?url';
	import { setAppearance } from './appearance.js';
	import { pages } from './pages.js';
	import type { LayoutProps } from './$types.js';

	let { children }: LayoutProps = $props();

	const storageKey = 'palta-ui.gallery.appearance';
	// The gallery runs under `vite dev` only, which serves the tokens dist directory as is: the
	// font sheets are in `css/fonts/` next to `css/tokens.css`.
	const fontsHref = `${tokensSheet.slice(0, tokensSheet.lastIndexOf('/'))}/fonts`;
	const prepaintScript = `<script>${prepaint}paltaPrepaint(${JSON.stringify(storageKey)}, ${JSON.stringify(fontsHref)});<${'/'}script>`;
	const labels: Record<string, string> = { font: 'Font pair' };

	// On the server this is every default; in the browser it matches what the pre-paint script
	// applied.
	const appearance = $state(readAppearance(storageKey));
	setAppearance(appearance);
	const selected: Readonly<Record<string, unknown>> = appearance;

	function update(change: Record<string, string | boolean>) {
		const applied = applyAppearance(
			document.documentElement,
			{ ...appearance, ...change },
			{ fontsHref }
		);
		Object.assign(appearance, applied);
		try {
			localStorage.setItem(storageKey, JSON.stringify(applied));
		} catch {
			// Without storage the choice lasts until the next reload.
		}
	}
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- static script built from package files, runs before first paint -->
	{@html prepaintScript}
</svelte:head>

<div class="shell">
	<aside>
		<nav aria-label="Pages">
			<ul>
				{#each pages as { id, label } (id)}
					<li>
						<a href={resolve(id)} aria-current={page.route.id === id ? 'page' : undefined}
							>{label}</a
						>
					</li>
				{/each}
			</ul>
		</nav>

		<fieldset>
			<legend>Appearance</legend>
			{#each Object.entries(modifiers) as [name, modifier] (name)}
				<label>
					{labels[name] ?? name[0].toUpperCase() + name.slice(1)}
					<select
						{name}
						value={selected[name]}
						onchange={(event) => update({ [name]: event.currentTarget.value })}
					>
						{#each modifier.contexts as context (context)}
							<option>{context}</option>
						{/each}
					</select>
				</label>
			{/each}
			<label class="check">
				<input
					type="checkbox"
					name="reducedMotion"
					checked={appearance.reducedMotion}
					onchange={(event) => update({ reducedMotion: event.currentTarget.checked })}
				/>
				Reduced motion
			</label>
		</fieldset>
	</aside>

	<main>
		{@render children()}
	</main>
</div>

<style>
	.shell {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		min-block-size: 100dvh;
	}

	aside {
		position: sticky;
		inset-block-start: 0;
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-8);
		block-size: 100dvh;
		overflow-y: auto;
		padding: var(--palta-space-4);
	}

	ul {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	nav a {
		display: flex;
		align-items: center;
		min-block-size: var(--palta-row-h);
		padding-inline: var(--palta-space-3);
		border-radius: var(--palta-radius-sm);
		color: var(--palta-color-content-secondary);
		text-decoration: none;
	}

	nav a:hover {
		background-color: var(--palta-color-state-hover);
	}

	nav a[aria-current='page'] {
		background-color: var(--palta-color-control-fill-hover);
		color: var(--palta-color-content-primary);
	}

	fieldset {
		display: grid;
		gap: var(--palta-space-3);
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-block-end: var(--palta-space-3);
		padding: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	label {
		display: grid;
		gap: var(--palta-space-1);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	label.check {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	select {
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-2);
		border: 0;
		border-radius: var(--palta-radius-sm);
		background-color: var(--palta-color-control-fill);
		box-shadow: var(--palta-shadow-raised);
		color: inherit;
	}

	input[type='checkbox'] {
		inline-size: var(--palta-space-4);
		block-size: var(--palta-space-4);
		margin: 0;
		accent-color: var(--palta-color-accent);
	}

	main {
		margin: var(--palta-gap-canvas);
		margin-inline-start: 0;
		padding: var(--palta-space-8);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: var(--palta-shadow-canvas);
	}
</style>
