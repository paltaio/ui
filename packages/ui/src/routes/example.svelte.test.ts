import type { Component } from 'svelte';
import { expect, test, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	alpha,
	forcedColors,
	line,
	outline,
	shownColors
} from '#lib/components/style.test.utils.js';
import GalleryHarness, { type GalleryPageProps } from './GalleryHarness.test.svelte';
import { pages } from './pages.js';

const appPage = vi.hoisted(() => ({ url: new URL('http://localhost/') }));
vi.mock('$app/state', () => ({ page: appPage }));

const modules = import.meta.glob<{ default: Component<GalleryPageProps> }>(
	['./+page.svelte', './*/+page.svelte'],
	{ eager: true }
);

/** The boxes a gallery `.frame` may not hold, by name. */
const boxes = {
	'surface Card': ".palta-card[data-variant='surface']",
	'card Table': ".palta-table-container[data-variant='card']",
	Callout: '.palta-callout',
	CodeBlock: '.palta-code-block',
	'bare Prose pre': '.palta-prose pre:not([data-slot])',
	'bubble Message': ".palta-message[data-variant='bubble']",
	ToolCall: '.palta-tool-call',
	Question: '.palta-question',
	'.frame': '.frame'
} as const;

const sides = ['top', 'right', 'bottom', 'left'] as const;

/**
 * What an element draws of its own, as `property value`: border widths, outline, box shadow,
 * background and padding.
 */
function drawn(element: Element) {
	const style = getComputedStyle(element);
	const plain = [
		...sides.map((side) => [`border-${side}-width`, '0px']),
		['outline-style', 'none'],
		['box-shadow', 'none'],
		['background-image', 'none'],
		...sides.map((side) => [`padding-${side}`, '0px'])
	];
	const found = plain
		.map(([property, value]) => [property, style.getPropertyValue(property), value])
		.filter(([, value, none]) => value !== none)
		.map(([property, value]) => `${property} ${value}`);
	if (alpha(style.backgroundColor) > 0) found.push(`background-color ${style.backgroundColor}`);
	return found;
}

/** The gallery page and the title of the example section that holds `element`. */
const where = (id: string, element: Element) =>
	`${id} "${element.closest('section')?.querySelector('h2')?.textContent?.trim()}"`;

interface Scan {
	/** Every `.stage`, with what it draws in normal rendering and in forced colors. */
	stages: { place: string; normal: string[]; forced: string[] }[];
	/** Every `.frame` in a stage: whether it draws a ring, and its outline in forced colors. */
	ringFrames: { place: string; ring: boolean; outline: string[] }[];
	/** The boxes each `.frame` holds, one line per frame and kind of box. */
	held: string[];
	frames: number;
}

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

/** Renders every gallery page once, reading it in normal rendering, then in forced colors. */
async function walk(): Promise<Scan> {
	const scan: Scan = { stages: [], ringFrames: [], held: [], frames: 0 };
	await commands.emulateForcedColors(false);
	for (const { id } of pages) {
		const module = modules[id === '/' ? './+page.svelte' : `.${id}/+page.svelte`];
		if (!module) throw new Error(`no gallery page at ${id}`);
		appPage.url = new URL(id, 'http://localhost/');
		const { unmount } = await render(GalleryHarness, { page: module.default });

		const stages = [...document.querySelectorAll('.stage')];
		const normal = stages.map(drawn);
		const ringFrames = [...document.querySelectorAll('.stage .frame')];
		const ringed = ringFrames.map((frame) => ring(getComputedStyle(frame).boxShadow));
		const frames = [...document.querySelectorAll('.frame')];
		for (const frame of frames) {
			for (const [name, selector] of Object.entries(boxes)) {
				const count = frame.querySelectorAll(selector).length;
				if (count > 0) scan.held.push(`${where(id, frame)}: .frame holds ${count} ${name}`);
			}
		}
		scan.frames += frames.length;

		await commands.emulateForcedColors(true);
		stages.forEach((stage, index) => {
			scan.stages.push({ place: where(id, stage), normal: normal[index], forced: drawn(stage) });
		});
		ringFrames.forEach((frame, index) => {
			scan.ringFrames.push({
				place: where(id, frame),
				ring: ringed[index],
				outline: outline(frame)
			});
		});
		await commands.emulateForcedColors(false);
		await unmount();
	}
	return scan;
}

let scanned: Promise<Scan> | undefined;
/** The one walk over the gallery pages that every test here reads. */
const scan = () => (scanned ??= walk());

test('no gallery stage draws a border, outline, shadow, background or padding, in normal rendering or in forced colors', async () => {
	const { stages } = await scan();
	const wrong = stages.flatMap(({ place, normal, forced }) => [
		...(normal.length > 0 ? [`${place}: ${normal.join(', ')}`] : []),
		...(forced.length > 0 ? [`${place} in forced colors: ${forced.join(', ')}`] : [])
	]);

	expect(stages.length).toBeGreaterThan(0);
	expect(wrong).toEqual([]);
}, 300_000);

test('in forced colors only the gallery frames that draw a ring have a 1px CanvasText outline', async (context) => {
	const system = await forcedColors(context);
	const edge = line(system('CanvasText'), '0px');
	await commands.emulateForcedColors(false);
	const { ringFrames } = await scan();
	const wrong: string[] = [];

	for (const { place, ring: ringed, outline: shown } of ringFrames) {
		const ok = ringed ? shown.join() === edge.join() : shown[0] === 'none';
		if (!ok) wrong.push(`${place}: ${ringed ? 'ring' : 'no ring'}, outline ${shown.join(' ')}`);
	}

	expect(ringFrames.length).toBeGreaterThan(0);
	expect(wrong).toEqual([]);
}, 300_000);

test('no gallery frame holds a box', async () => {
	const { held, frames } = await scan();

	expect(frames).toBeGreaterThan(0);
	expect(held).toEqual([]);
}, 300_000);
