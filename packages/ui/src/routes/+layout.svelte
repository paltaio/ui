<script lang="ts">
	import '#lib/styles/base.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { applyAppearance, modifiers, readAppearance } from '@paltaio/ui-tokens/appearance';
	import prepaint from '@paltaio/ui-tokens/prepaint.js?raw';
	import tokensSheet from '@paltaio/ui-tokens/css/tokens.css?url';
	import displayFont from '@paltaio/ui-tokens/fonts/bricolage-grotesque/bricolage-grotesque-latin-opsz-normal.woff2?url';
	import monoFont from '@paltaio/ui-tokens/fonts/fragment-mono/fragment-mono-latin-400-normal.woff2?url';
	import bodyFont from '@paltaio/ui-tokens/fonts/instrument-sans/instrument-sans-latin-wght-normal.woff2?url';
	import { Field, Sidebar, Toaster } from '#lib';
	import { setAppearance } from './appearance.js';
	import { components, guides, href, type GalleryPage } from './pages.js';
	import type { LayoutProps } from './$types.js';

	let { children }: LayoutProps = $props();

	const storageKey = 'palta-ui.gallery.appearance';
	// The gallery runs under `vite dev` only, which serves the tokens dist directory as is: the
	// font sheets are in `css/fonts/` next to `css/tokens.css`.
	const fontsHref = `${tokensSheet.slice(0, tokensSheet.lastIndexOf('/'))}/fonts`;
	// The latin faces of the default font context, as its stylesheet declares them. Every page uses
	// all three.
	const latinRange =
		'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
	const defaultFaces = [
		{ family: 'Instrument Sans', url: bodyFont, weight: '400 700' },
		{ family: 'Bricolage Grotesque', url: displayFont, weight: '200 800' },
		{ family: 'Fragment Mono', url: monoFont, weight: '400' }
	];
	// Starts loading those faces when the default context applies; a failed load throws nothing.
	const fontScript =
		`if (document.documentElement.dataset.font === ${JSON.stringify(modifiers.font.default)}) ` +
		`for (const { family, url, weight } of ${JSON.stringify(defaultFaces)}) {` +
		`const face = new FontFace(family, 'url(' + new URL(url, location.href).href + ') format("woff2")', ` +
		`{ weight, display: 'swap', unicodeRange: ${JSON.stringify(latinRange)} });` +
		'document.fonts.add(face);' +
		'face.load().catch(() => {});' +
		'}';
	const prepaintScript = `<script>${prepaint}paltaPrepaint(${JSON.stringify(storageKey)}, ${JSON.stringify(fontsHref)});${fontScript}<${'/'}script>`;
	const labels: Record<string, string> = { font: 'Font pair' };

	/** Whether the Appearance group in the panel is open, saved next to the appearance. */
	function readAppearanceOpen() {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
			return (
				typeof saved === 'object' &&
				saved !== null &&
				'appearanceOpen' in saved &&
				saved.appearanceOpen === true
			);
		} catch {
			return false;
		}
	}

	// On the server this is every default; in the browser it matches what the pre-paint script
	// applied.
	const appearance = $state(readAppearance(storageKey));
	setAppearance(appearance);
	const selected: Readonly<Record<string, unknown>> = appearance;
	let appearanceOpen = $state(readAppearanceOpen());

	function save() {
		try {
			localStorage.setItem(storageKey, JSON.stringify({ ...appearance, appearanceOpen }));
		} catch {
			// Without storage the choice lasts until the next reload.
		}
	}

	function update(change: Record<string, string | boolean>) {
		Object.assign(
			appearance,
			applyAppearance(document.documentElement, { ...appearance, ...change }, { fontsHref })
		);
		save();
	}

	$effect(() => {
		document.documentElement.dataset.hydrated = '';
		return () => {
			delete document.documentElement.dataset.hydrated;
		};
	});
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- static script built from package files, runs before first paint -->
	{@html prepaintScript}
</svelte:head>

{#snippet rows(list: GalleryPage[])}
	<Sidebar.Menu>
		{#each list as { id, label, icon } (id)}
			<Sidebar.Item>
				<Sidebar.Button href={href(id)} {icon} active={page.url.pathname === href(id)}>
					{label}
				</Sidebar.Button>
			</Sidebar.Item>
		{/each}
	</Sidebar.Menu>
{/snippet}

<!-- The Sidebar page demonstrates the shortcut on its own example. -->
<Sidebar.Root shortcut={page.url.pathname === resolve('/sidebar') ? false : undefined}>
	<Sidebar.Panel label="Pages">
		<Sidebar.Header class="brand">
			<Sidebar.Trigger class="panel-trigger" />
			<span class="name">palta-ui</span>
		</Sidebar.Header>

		<Sidebar.Content>
			{@render rows(guides)}
			<Sidebar.Group label="Components">
				{@render rows(components)}
			</Sidebar.Group>
		</Sidebar.Content>

		<Sidebar.Footer>
			<Sidebar.Group
				label="Appearance"
				collapsible
				bind:open={
					() => appearanceOpen,
					(open) => {
						appearanceOpen = open;
						save();
					}
				}
			>
				<div class="appearance">
					{#each Object.entries(modifiers) as [name, modifier] (name)}
						<Field label={labels[name] ?? name[0].toUpperCase() + name.slice(1)}>
							{#snippet child({ props })}
								<span class="palta-select">
									<select
										{...props}
										{name}
										value={selected[name]}
										onchange={(event) => update({ [name]: event.currentTarget.value })}
									>
										{#each modifier.contexts as context (context)}
											<option>{context}</option>
										{/each}
									</select>
								</span>
							{/snippet}
						</Field>
					{/each}
					<Field label="Reduced motion">
						{#snippet child({ props })}
							<input
								{...props}
								type="checkbox"
								class="palta-checkbox"
								name="reducedMotion"
								checked={appearance.reducedMotion}
								onchange={(event) => update({ reducedMotion: event.currentTarget.checked })}
							/>
						{/snippet}
					</Field>
				</div>
			</Sidebar.Group>
		</Sidebar.Footer>
	</Sidebar.Panel>

	<Sidebar.Inset class="gallery-page">
		<header class="bar">
			<Sidebar.Trigger />
			<span class="name">palta-ui</span>
		</header>
		<main>
			{@render children()}
		</main>
	</Sidebar.Inset>
</Sidebar.Root>

<Toaster />

<style>
	/* The gallery's pages start with no page header to line the brand row up with. */
	:global(.palta-sidebar-header.brand) {
		flex-direction: row;
		align-items: center;
		gap: var(--palta-space-2);
		padding-block-start: var(--palta-space-2);
	}

	/* A small button is narrower than a row; the margin puts its icon on the row icons' center line. */
	:global(.panel-trigger) {
		margin-inline-start: calc((var(--palta-control-md) - var(--palta-control-sm)) / 2);
	}

	.name {
		font-family: var(--palta-font-display);
		font-weight: var(--palta-weight-strong);
		white-space: nowrap;
	}

	/* The page is the inset's panel on the base surface, edged by the card ring. */
	:global(.palta-sidebar-inset.gallery-page) {
		border: 1px solid var(--palta-color-border-panel);
		box-shadow: none;
	}

	/* Keeps its expanded width while the panel collapses, so no label rewraps and moves the footer. */
	.appearance {
		display: grid;
		min-inline-size: calc(var(--palta-measure-sidebar) - 2 * var(--palta-space-2));
		gap: var(--palta-space-3);
		padding-inline: var(--palta-space-2);
		padding-block-end: var(--palta-space-2);
	}

	/* Beside the page the panel has its own trigger; the bar only opens the sheet. */
	.bar {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		display: none;
		align-items: center;
		gap: var(--palta-space-2);
		padding: var(--palta-space-2);
		border-block-end: 1px solid var(--palta-color-border-panel);
		background-color: var(--palta-color-surface-canvas);
	}

	main {
		padding: var(--palta-space-8);
	}

	@container palta-sidebar-narrow (width >= 0) {
		:global(.palta-sidebar-inset.gallery-page) {
			border: 0;
		}

		.bar {
			display: flex;
		}

		main {
			padding: var(--palta-space-4) var(--palta-space-4) var(--palta-space-8);
		}
	}
</style>
