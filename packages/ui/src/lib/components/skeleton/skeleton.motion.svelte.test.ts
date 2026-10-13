import { expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SkeletonHarness from './SkeletonHarness.test.svelte';

const byTestId = (id: string) => page.getByTestId(id).element() as HTMLElement;

const animation = (element: Element, name: string) => {
	const found = element
		.getAnimations()
		.find((item) => item instanceof CSSAnimation && item.animationName === name);
	if (!found) throw new Error(`no ${name} animation`);
	return found;
};

const opacity = (element: Element) => Number(getComputedStyle(element).opacity);

test('the Root is transparent for the delay, then fades in', async () => {
	await render(SkeletonHarness);
	const root = byTestId('root');
	const show = animation(root, 'palta-skeleton-show');
	const timing = show.effect?.getComputedTiming();
	const moderate = getComputedStyle(root).getPropertyValue('--palta-duration-moderate').trim();
	const duration = moderate.endsWith('ms') ? parseFloat(moderate) : parseFloat(moderate) * 1000;

	expect(timing?.delay).toBe(300);
	expect(duration).toBeGreaterThan(0);
	expect(timing?.duration).toBe(duration);
	show.pause();
	show.currentTime = 150;
	expect(opacity(root)).toBe(0);
	show.currentTime = 300 + duration / 2;
	expect(opacity(root)).toBeGreaterThan(0);
	expect(opacity(root)).toBeLessThan(1);
	show.finish();
	expect(opacity(root)).toBe(1);
});

test('items pulse in phase from the Root mount, and stop after 4.8 seconds', async () => {
	const { rerender } = await render(SkeletonHarness);
	const first = animation(byTestId('text'), 'palta-skeleton-pulse');

	await new Promise((done) => setTimeout(done, 500));
	await rerender({ second: true });
	const second = animation(byTestId('circle'), 'palta-skeleton-pulse');

	expect(first.startTime).not.toBeNull();
	// Engines keep start times to the microsecond.
	expect(Number(second.startTime)).toBeCloseTo(Number(first.startTime), 3);

	const item = byTestId('text');
	expect(first.effect?.getComputedTiming().endTime).toBe(4800);
	first.currentTime = 1200;
	expect(opacity(item)).toBeCloseTo(0.5, 2);
	first.currentTime = 4800;
	expect(first.playState).toBe('finished');
	expect(opacity(item)).toBe(1);
});

test('no fade and no pulse under a data-rm ancestor', async () => {
	await render(SkeletonHarness, { second: true, reducedMotion: true });
	const root = byTestId('root');

	expect(byTestId('text').getAnimations()).toHaveLength(0);
	expect(byTestId('circle').getAnimations()).toHaveLength(0);
	const show = animation(root, 'palta-skeleton-show');
	expect(show.effect?.getComputedTiming().duration).toBe(0);
	expect(show.effect?.getComputedTiming().delay).toBe(300);
});

test('no pulse when the user prefers reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await render(SkeletonHarness);
	expect(byTestId('text').getAnimations()).toHaveLength(1);

	await commands.emulateReducedMotion(true);
	expect(byTestId('text').getAnimations()).toHaveLength(0);
	expect(
		animation(byTestId('root'), 'palta-skeleton-show').effect?.getComputedTiming().duration
	).toBe(0);
});
