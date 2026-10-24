import { expect, onTestFinished, test } from 'vitest';
import { commands, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, frames, slot, wait } from '../shared.test.utils.js';
import { computed, near, rect, settle, transitions } from '../style.test.utils.js';
import MeterHarness from './MeterHarness.test.svelte';
import ProgressHarness from './ProgressHarness.test.svelte';

const root = () => page.getByTestId('root').element() as HTMLElement;

/** How far the fill of a meter or progress bar reaches into the track from its inline start, in pixels. */
function reach(fill = 'meter-fill') {
	const track = rect(root());
	return Math.max(0, Math.min(track.right, rect(slot(fill)).right) - track.left);
}

/** The thickness of the bar, the length of its smallest fill. */
const thickness = () => rect(root()).height;

/**
 * Expects one `translate` transition on the fill, created by the engine's own rendering of the
 * frame before, that starts with the fill empty and ends at `fraction` of the track.
 */
async function expectGrowth(fill: string, fraction: number) {
	const moving = transitions(slot(fill));
	expect(moving.map((transition) => transition.transitionProperty)).toEqual(['translate']);
	const [transition] = moving;
	transition.pause();
	transition.currentTime = 0;
	expect(reach(fill), 'fill where the transition starts').toBeLessThanOrEqual(thickness() + 1);

	transition.play();
	await settle(root());
	near(reach(fill), rect(root()).width * fraction, 'fill once settled');
}

const milliseconds = (time: string) =>
	time.endsWith('ms') ? Number.parseFloat(time) : Number.parseFloat(time) * 1000;

/**
 * Mounts a smooth meter and expects its fill at its value in the first frame, then changes the
 * value and expects the fill at its new place in the next frame, both with no transition. Then
 * expects a smooth indeterminate bar to rest still in the middle of its track.
 */
async function expectStill(props: { reducedMotion?: boolean }) {
	const meter = await render(MeterHarness, { ...props, smooth: true, value: 20, later: true });
	meter.component.show();
	await frame();
	expect(transitions(slot('meter-fill'))).toEqual([]);
	near(reach(), rect(root()).width * 0.2, 'fill in the first frame');

	meter.component.set(80);
	await frame();
	expect(transitions(slot('meter-fill'))).toEqual([]);
	near(reach(), rect(root()).width * 0.8, 'fill after the change');
	await meter.unmount();

	await render(ProgressHarness, { ...props, smooth: true });
	const fill = slot('progress-fill');
	const track = rect(root());
	const box = rect(fill);
	expect(fill.getAnimations()).toEqual([]);
	expect(box.width).toBeGreaterThan(0);
	near((box.left + box.right) / 2, (track.left + track.right) / 2, 'indeterminate fill center');
}

test('a value change moves the fill with one translate transition, moderate and standard', async () => {
	const { rerender } = await render(MeterHarness, { value: 20 });
	const fill = slot('meter-fill');
	expect(transitions(fill)).toEqual([]);

	await rerender({ value: 80 });
	await frame();
	const moving = transitions(fill);
	expect(moving).toHaveLength(1);
	const [transition] = moving;
	expect(transition.transitionProperty).toBe('translate');
	const timing = transition.effect!.getTiming();
	expect(timing.duration).toBe(
		milliseconds(computed('transition-duration', 'var(--palta-duration-moderate)', root()))
	);
	expect(timing.easing).toBe(
		computed('transition-timing-function', 'var(--palta-ease-standard)', root())
	);

	await settle(root());
	near(reach(), rect(root()).width * 0.8, 'fill after the transition');
});

test('under a data-rm ancestor the fill jumps to a new value and the indeterminate fill rests centered', async () => {
	await expectStill({ reducedMotion: true });
});

test('when the user prefers reduced motion the fill jumps to a new value and the indeterminate fill rests centered', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await expectStill({});
});

test('a smooth meter grows from empty when it first shows', async () => {
	const { component } = await render(MeterHarness, { smooth: true, value: 60, later: true });
	component.show();
	// The first frame renders the new meter with nothing read before it.
	await frames(2);
	await expectGrowth('meter-fill', 0.6);
});

test('a smooth meter fed a value every 200 ms moves at an even speed, with no pulse per update', async () => {
	const { component } = await render(MeterHarness, { smooth: true, value: 0 });
	await frame();
	const interval = 200;
	const updates = 10;
	// Updates and samples both run on rendered frames and their timeline times, so a late frame
	// delays an update with the samples around it and a dropped frame shows as a gap.
	const samples = await new Promise<{ time: number; reach: number }[]>((resolve) => {
		const out: { time: number; reach: number }[] = [];
		let start: number | undefined;
		let sent = 0;
		const step = (time: number) => {
			start ??= time;
			out.push({ time: time - start, reach: reach() });
			if (sent < updates && time - start >= sent * interval) component.set(++sent * 2);
			if (time - start < updates * interval) requestAnimationFrame(step);
			else resolve(out);
		};
		requestAnimationFrame(step);
	});

	// From the third update to the last, where a steady stream has settled.
	const steady = samples.filter(
		({ time }) => time >= 2 * interval && time <= (updates - 1) * interval
	);
	const gaps = steady.slice(1).map(({ time }, index) => time - steady[index].time);
	expect(steady.length, 'rendered frames').toBeGreaterThanOrEqual(25);
	expect(Math.max(...gaps), 'longest gap between frames, ms').toBeLessThanOrEqual(50);

	// The speed over each span of at least 50 ms that starts at a frame.
	const speeds: number[] = [];
	for (const [index, from] of steady.entries()) {
		const to = steady.slice(index + 1).find(({ time }) => time - from.time >= 50);
		if (to) speeds.push(((to.reach - from.reach) / (to.time - from.time)) * 1000);
	}
	const slowest = Math.min(...speeds);
	const fastest = Math.max(...speeds);
	expect(fastest, 'fastest speed, px/s').toBeGreaterThan(0);
	expect(
		slowest / fastest,
		`slowest ${slowest} against fastest ${fastest} px/s`
	).toBeGreaterThanOrEqual(0.55);
});

test('a smooth bar leaving indeterminate grows its fill from empty', async () => {
	const { component } = await render(ProgressHarness, { smooth: true });
	await wait(600);

	component.set(20);
	await frames(2);
	await expectGrowth('progress-fill', 0.2);
});

test('a smooth indeterminate bar only sweeps, with no transition into the sweep', async (context) => {
	if (server.browser === 'chromium')
		context.skip('Chromium starts no transition from a starting style under a running animation');
	const { component } = await render(ProgressHarness, { smooth: true, later: true });
	component.show();
	await frames(2);

	const kinds = slot('progress-fill')
		.getAnimations()
		.map((animation) =>
			animation instanceof CSSTransition
				? `transition of ${animation.transitionProperty}`
				: animation instanceof CSSAnimation
					? `animation ${animation.animationName}`
					: 'script animation'
		);
	expect(kinds).toEqual(['animation palta-meter-sweep']);
});
