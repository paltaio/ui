import type { Component } from 'svelte';
import { expect, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { forcedColors, line, outline, shownColors } from '#lib/components/style.test.utils.js';
import ExampleStages from './ExampleStages.test.svelte';
import GalleryHarness, { type GalleryPageProps } from './GalleryHarness.test.svelte';
import { pages } from './pages.js';

const appPage = vi.hoisted(() => ({ url: new URL('http://localhost/') }));
vi.mock('$app/state', () => ({ page: appPage }));

const modules = import.meta.glob<{ default: Component<GalleryPageProps> }>(
	['./+page.svelte', './*/+page.svelte'],
	{ eager: true }
);

const stage = (demo: string) => page.getByTestId(demo).element().closest('.stage')!;

test('in forced colors a default stage has a Canvas border', async (context) => {
	const system = await forcedColors(context);
	await render(ExampleStages);

	expect(getComputedStyle(stage('default')).borderTopColor).toBe(system('Canvas'));
});

/** The layers of a computed `box-shadow`, split at the commas outside color functions. */
const layers = (value: string) => (value === 'none' ? [] : value.split(/,(?![^(]*\))/));

/** Whether a computed `box-shadow` draws a ring: an outer layer with no offset or blur that shows. */
function ring(value: string) {
	return layers(value).some((layer) => {
		const [color] = shownColors(layer);
		if (layer.includes('inset') || color === undefined) return false;
		const lengths = layer
			.replace(color, '')
			.match(/-?[\d.]+px/g)
			?.map(Number.parseFloat);
		return (
			lengths !== undefined &&
			lengths.length === 4 &&
			lengths[0] === 0 &&
			lengths[1] === 0 &&
			lengths[2] === 0 &&
			lengths[3] > 0
		);
	});
}

test('in forced colors only the gallery frames that draw a ring have a 1px CanvasText outline', async (context) => {
	const system = await forcedColors(context);
	const edge = line(system('CanvasText'), '0px');
	await commands.emulateForcedColors(false);
	const wrong: string[] = [];
	let frames = 0;

	for (const { id } of pages) {
		const module = modules[id === '/' ? './+page.svelte' : `.${id}/+page.svelte`];
		if (!module) throw new Error(`no gallery page at ${id}`);
		appPage.url = new URL(id, 'http://localhost/');
		const { unmount } = await render(GalleryHarness, { page: module.default });
		const found = [...document.querySelectorAll('.stage .frame')];
		const ringed = found.map((frame) => ring(getComputedStyle(frame).boxShadow));
		await commands.emulateForcedColors(true);
		found.forEach((frame, index) => {
			const title = frame.closest('section')?.querySelector('h2')?.textContent?.trim();
			const drawn = outline(frame);
			const ok = ringed[index] ? drawn.join() === edge.join() : drawn[0] === 'none';
			if (!ok) {
				wrong.push(
					`${id} "${title}": ${ringed[index] ? 'ring' : 'no ring'}, outline ${drawn.join(' ')}`
				);
			}
		});
		frames += found.length;
		await commands.emulateForcedColors(false);
		await unmount();
	}

	expect(frames).toBeGreaterThan(0);
	expect(wrong).toEqual([]);
}, 300_000);
