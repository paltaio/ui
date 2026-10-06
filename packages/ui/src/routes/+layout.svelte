<script lang="ts">
	import '#lib/styles/base.css';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import prepaint from '@palta/tokens/prepaint.js?raw';
	import tokensSheet from '@palta/tokens/css/tokens.css?url';
	import { setAppearance, tokens, type Appearance } from './appearance.js';
	import { pages } from './pages.js';
	import type { LayoutProps } from './$types.js';

	let { children }: LayoutProps = $props();

	const storageKey = 'palta-ui.gallery.appearance';
	// The gallery runs under `vite dev` only, which serves the tokens dist directory as is: the
	// font sheets are in `css/fonts/` next to `css/tokens.css`.
	const fontsHref = `${tokensSheet.slice(0, tokensSheet.lastIndexOf('/'))}/fonts`;
	const prepaintScript = `<script>${prepaint}paltaPrepaint(${JSON.stringify(storageKey)}, ${JSON.stringify(fontsHref)});<${'/'}script>`;
	const labels: Record<string, string> = { font: 'Font pair' };

	const modifiers = Object.entries(tokens.modifiers);
	const appearance: Appearance = $state({
		contexts: Object.fromEntries(modifiers.map(([name, modifier]) => [name, modifier.default])),
		reducedMotion: false
	});
	setAppearance(appearance);

	onMount(() => {
		// The pre-paint script has applied the saved appearance to <html> already.
		const root = document.documentElement;
		for (const [name, modifier] of modifiers) {
			appearance.contexts[name] = root.getAttribute(`data-${name}`) ?? modifier.default;
		}
		appearance.reducedMotion = root.hasAttribute('data-rm');
	});

	function save() {
		try {
			localStorage.setItem(
				storageKey,
				JSON.stringify({ ...appearance.contexts, reducedMotion: appearance.reducedMotion })
			);
		} catch {
			// Without storage the choice lasts until the next reload.
		}
	}

	function loadFontSheet(font: string) {
		const href = `${fontsHref}/${font}.css`;
		const links = document.head.querySelectorAll('link[rel="stylesheet"]');
		if ([...links].some((link) => link.getAttribute('href') === href)) return;
		const link = document.createElement('link');
		link.rel = 'stylesheet';
		link.href = href;
		document.head.append(link);
	}

	function selectContext(name: string, value: string) {
		const root = document.documentElement;
		const modifier = tokens.modifiers[name];
		if (modifier.schemes) {
			root.classList.add('palta-theme-swap');
			requestAnimationFrame(() =>
				requestAnimationFrame(() => root.classList.remove('palta-theme-swap'))
			);
		}
		if (modifier.stylesheets && value !== modifier.default) loadFontSheet(value);
		root.setAttribute(`data-${name}`, value);
		const scheme = modifier.schemes?.[value];
		if (scheme) root.style.colorScheme = scheme;
		appearance.contexts[name] = value;
		save();
	}

	function setReducedMotion(on: boolean) {
		document.documentElement.toggleAttribute('data-rm', on);
		appearance.reducedMotion = on;
		save();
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
			{#each modifiers as [name, modifier] (name)}
				<label>
					{labels[name] ?? name[0].toUpperCase() + name.slice(1)}
					<select
						{name}
						value={appearance.contexts[name]}
						onchange={(event) => selectContext(name, event.currentTarget.value)}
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
					onchange={(event) => setReducedMotion(event.currentTarget.checked)}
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
		border-inline-end: 1px solid var(--palta-color-border-default);
		background-color: var(--palta-color-surface-canvas);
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
		background-color: var(--palta-color-state-selected);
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
		border: 1px solid var(--palta-color-border-strong);
		border-radius: var(--palta-radius-sm);
		background-color: var(--palta-color-surface-card);
		color: inherit;
	}

	input[type='checkbox'] {
		inline-size: var(--palta-space-4);
		block-size: var(--palta-space-4);
		margin: 0;
		accent-color: var(--palta-color-accent);
	}

	main {
		padding: var(--palta-space-8);
	}
</style>
