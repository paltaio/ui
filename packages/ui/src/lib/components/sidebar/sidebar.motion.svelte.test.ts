import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SidebarHarness from './SidebarHarness.test.svelte';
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
