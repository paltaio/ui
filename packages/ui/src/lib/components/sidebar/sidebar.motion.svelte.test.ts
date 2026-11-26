import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SidebarHarness from './SidebarHarness.test.svelte';
import SidebarRowMarksHarness from './SidebarRowMarksHarness.test.svelte';
import { box, panel, token, trigger } from './sidebar.test.utils.js';

test('the width animates over duration and easing, and the page beside it follows without a jump', async () => {
	await render(SidebarHarness, { duration: 10000, easing: 'linear' });
	const node = panel().element();
	const inset = page.getByTestId('inset').element();
	const full = token('--palta-measure-sidebar');
	const collapsed = token('--palta-measure-sidebar-collapsed');

	(trigger().element() as HTMLElement).click();
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const [animation] = node.getAnimations();
	animation.pause();
	const timing = animation.effect?.getComputedTiming();
	expect(timing?.duration).toBe(10000);
	expect(timing?.easing).toBe('linear');

	let previous = Infinity;
	for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
		animation.currentTime = 10000 * fraction;
		const width = box(node).width;
		expect(width).toBeLessThanOrEqual(previous);
		expect(width).toBeCloseTo(full - (full - collapsed) * fraction, 0);
		expect(box(inset).left).toBeCloseTo(box(node).right, 1);
		previous = width;
	}
	animation.finish();
	await expect.poll(() => node.getAnimations()).toEqual([]);
	expect(box(node).width).toBe(collapsed);
});

test('by default the width animates over the panel duration with the standard easing', async () => {
	await render(SidebarHarness, { panelDuration: '10s' });
	const node = panel().element();

	(trigger().element() as HTMLElement).click();
	await expect.poll(() => node.getAnimations().length).toBe(1);
	const [animation] = node.getAnimations();
	const timing = animation.effect?.getComputedTiming();
	expect(timing?.duration).toBe(10000);
	expect(timing?.easing).toBe('cubic-bezier(0.2, 0, 0, 1)');
	animation.finish();
});

const hairline = () =>
	getComputedStyle(
		panel().element().querySelector('[data-slot="sidebar-group-label"]')!,
		'::after'
	);

/** Clicks the trigger, pauses every animation it starts, and returns a function that seeks them. */
async function pauseToggle() {
	(trigger().element() as HTMLElement).click();
	await expect.poll(() => panel().element().getAnimations().length).toBe(1);
	const animations = document.getAnimations();
	for (const animation of animations) animation.pause();
	return (time: number) => {
		for (const animation of animations) animation.currentTime = time;
	};
}

test('collapsing, a group label hairline stays hidden while the panel shrinks, then fades in', async () => {
	await render(SidebarHarness, { duration: 10000, easing: 'linear' });
	const seek = await pauseToggle();

	for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
		seek(10000 * fraction);
		expect(Number(hairline().opacity)).toBe(0);
	}
	seek(15000);
	expect(Number(hairline().opacity)).toBeCloseTo(0.5, 2);
	for (const animation of document.getAnimations()) animation.finish();
	await expect.poll(() => Number(hairline().opacity)).toBe(1);
});

test('by default a group label hairline stays hidden for the panel duration', async () => {
	await render(SidebarHarness, { panelDuration: '10s' });
	const seek = await pauseToggle();

	seek(5000);
	expect(Number(hairline().opacity)).toBe(0);
});

test('expanding, a group label hairline fades out while the panel widens', async () => {
	await render(SidebarHarness, { open: false, duration: 10000, easing: 'linear' });
	const seek = await pauseToggle();

	seek(2500);
	expect(hairline().content).toBe('""');
	expect(Number(hairline().opacity)).toBeCloseTo(0.75, 2);
	for (const animation of document.getAnimations()) animation.finish();
});

/**
 * Each two-line row's top and bottom, and the vertical center of each part that holds its place
 * in the row: the title line, a status or `ListRowContent` icon, the row's icon, an avatar.
 */
function twoLineRows() {
	const rows = [
		...panel().element().querySelectorAll<HTMLElement>('[data-slot="sidebar-button"]')
	].filter((row) => row.querySelector('[data-lines="2"]'));
	const parts = rows.map((row) => [
		...row.querySelectorAll(
			':scope > :is(.palta-icon, [data-slot="avatar"]), [data-slot="list-row-start"] > svg, [data-slot="list-row-title"]'
		)
	]);
	const names = rows.map((row, i) =>
		parts[i].map((part) => {
			const title = row.querySelector('[data-slot="list-row-title"]')?.textContent;
			let kind: string;
			if (part.matches('[data-slot="list-row-title"]')) kind = 'title line';
			else if (part.matches('[data-slot="avatar"]')) kind = 'avatar';
			else if (part.closest('[data-slot="list-row-start"]')) kind = 'start icon';
			else kind = 'row icon';
			return `${title}, ${kind}`;
		})
	);
	const sample = () =>
		rows.map((row, i) => {
			const edges = box(row);
			return {
				top: edges.top,
				bottom: edges.bottom,
				parts: parts[i].map((part) => box(part).top + box(part).height / 2)
			};
		});
	return { count: rows.length, names, sample };
}

// A part's position adds the row's top, its padding and its offset, each rounded to the layout
// unit (1/64px in Chromium and WebKit, 1/60px in Firefox): about 0.05px. A padding that moves with
// the row's height, 1px over the 3s, adds at most 1px times the easing's steepest slope (about 4)
// times a frame over 3s: about 0.02px. A snap of the padding is 1px.
const slack = 0.1;

test('collapsing and expanding, the title line and the marks of a two-line row move one way, no frame further than the row', async () => {
	const { rerender } = await render(SidebarRowMarksHarness, { duration: 3000 });
	const node = panel().element();
	const rows = twoLineRows();
	expect(rows.count).toBe(5);
	expect(rows.names.flat()).toHaveLength(10);
	const frame = 1000 / 60;

	for (const open of [false, true]) {
		const motion = open ? 'expanding' : 'collapsing';
		const frames = [rows.sample()];
		await rerender({ duration: 3000, open });
		await expect.poll(() => node.getAnimations().length).toBe(1);
		const animations = document.getAnimations();
		for (const animation of animations) animation.pause();
		const end = Number(node.getAnimations()[0].effect?.getComputedTiming().endTime);
		for (let time = 0; time < end; time += frame) {
			for (const animation of animations) animation.currentTime = time;
			frames.push(rows.sample());
		}
		for (const animation of animations) animation.finish();
		await expect.poll(() => node.getAnimations()).toEqual([]);
		frames.push(rows.sample());

		rows.names.forEach((parts, row) => {
			parts.forEach((name, part) => {
				const at = frames.map((f) => f[row].parts[part]);
				const way = Math.sign(at.at(-1)! - at[0]);
				for (let i = 1; i < frames.length; i++) {
					const step = at[i] - at[i - 1];
					const reach = Math.max(
						Math.abs(frames[i][row].top - frames[i - 1][row].top),
						Math.abs(frames[i][row].bottom - frames[i - 1][row].bottom)
					);
					const what = `${motion}, ${name}, frame ${i}: ${at[i - 1]} to ${at[i]}`;
					expect(step * way, `${what}, against its way`).toBeGreaterThanOrEqual(-slack);
					expect(Math.abs(step), `${what}, past the row's ${reach}px`).toBeLessThanOrEqual(
						reach + slack
					);
				}
			});
		});
	}
});
