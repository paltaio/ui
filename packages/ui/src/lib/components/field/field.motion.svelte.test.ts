import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { computed, finish, lasting, near, rect, seek } from '../style.test.utils.js';
import FieldHarness from './FieldHarness.test.svelte';
import { leaving, row } from './field.test.utils.js';

const field = () => page.getByTestId('field').element();
const control = () => page.getByTestId('control').element();
const next = () => page.getByRole('textbox', { name: 'Next' }).element();
const live = () => field().querySelector<HTMLElement>('[data-slot="field-error"]')!;

/** How much of `element` shows through its own opacity and that of its ancestors in the Field. */
function shown(element: Element) {
	let value = 1;
	for (let node: Element | null = element; node && node !== field(); node = node.parentElement) {
		value *= Number(getComputedStyle(node).opacity);
	}
	return value;
}

/** The height transition of the row, once it runs, and every animation in the row, paused. */
async function transition(node: Element) {
	const find = () =>
		node
			.getAnimations()
			.find(
				(animation): animation is CSSTransition =>
					animation instanceof CSSTransition &&
					animation.transitionProperty === 'grid-template-rows'
			);
	await expect.poll(find, { message: 'the row has a grid-template-rows transition' }).toBeDefined();
	const all = node.getAnimations({ subtree: true });
	for (const animation of all) animation.pause();
	return { height: find()!, all };
}

/**
 * The height of the row and the tops of the control and of the input under the Field at 49 even
 * steps of the paused motion, as a recording at 0.1x samples a 160ms motion at 30 frames a second.
 */
function sample(all: Animation[]) {
	const steps = 48;
	return Array.from({ length: steps + 1 }, (_, i) => {
		seek(all, i / steps);
		return { height: rect(row()).height, control: rect(control()).top, next: rect(next()).top };
	});
}

type Frame = ReturnType<typeof sample>[number];

/**
 * Fails unless each step moves the row toward its end by less than half a line, the control stays,
 * and the input under the Field moves with the row, and unless several steps fall between the ends.
 */
function expectSmooth(frames: Frame[], direction: 1 | -1, line: number) {
	const [first, last] = [frames[0], frames.at(-1)!];
	const [low, high] = [Math.min(first.height, last.height), Math.max(first.height, last.height)];
	frames.forEach((frame, i) => {
		near(frame.control, first.control, `step ${i}: the control`, 0.5);
		near(frame.next - first.next, frame.height - first.height, `step ${i}: under the Field`, 0.5);
		if (i === 0) return;
		const step = (frame.height - frames[i - 1].height) * direction;
		expect(step, `step ${i} turns back`).toBeGreaterThanOrEqual(-0.5);
		expect(step, `step ${i} jumps`).toBeLessThan(line / 2);
	});
	const between = frames.filter((frame) => frame.height > low + 1 && frame.height < high - 1);
	expect(between.length, 'steps between closed and open').toBeGreaterThan(5);
}

test('setting an error opens the row from 0 to its height, clipped, moving the content under it', async () => {
	const { rerender } = await render(FieldHarness, { quickDuration: '10s' });
	const node = row();
	const closed = rect(next()).top;
	near(rect(node).height, 0, 'closed', 0.5);

	await rerender({ error: 'Pick a window.' });
	expect(node.dataset.state).toBe('open');
	const { all } = await transition(node);
	const frames = sample(all);
	const full = frames.at(-1)!.height;
	const line = rect(live()).height;
	expect(full).toBeGreaterThan(line);
	near(frames[0].height, 0, 'the first step', 0.5);
	near(frames[0].next, closed, 'the first step under the Field', 0.5);
	expectSmooth(frames, 1, line);

	seek(all, 0.5);
	expect(['clip', 'hidden']).toContain(getComputedStyle(node).overflowY);
	finish(all);
	near(rect(node).height, full, 'open', 0.5);
	near(rect(next()).top, closed + full, 'open, under the Field', 0.5);
});

test('clearing the error closes the row over the last error, which shows until it closes', async () => {
	const { rerender } = await render(FieldHarness, {
		quickDuration: '10s',
		error: 'Pick a window.'
	});
	const node = row();
	finish(node.getAnimations({ subtree: true }));
	const full = rect(node).height;
	const open = rect(next()).top;
	const line = rect(live()).height;

	await rerender({ error: undefined });
	expect(node.dataset.state).toBe('closed');
	const { all } = await transition(node);
	const frames = sample(all);
	near(frames[0].height, full, 'the first step', 0.5);
	near(frames[0].next, open, 'the first step under the Field', 0.5);
	expectSmooth(frames, -1, line);
	near(frames.at(-1)!.height, 0, 'the last step', 0.5);

	seek(all, 0.25);
	const copy = leaving();
	expect(copy?.textContent?.trim()).toBe('Pick a window.');
	expect(copy!.checkVisibility({ visibilityProperty: true })).toBe(true);
	expect(rect(copy!).top).toBeLessThan(rect(node).bottom);
	expect(shown(copy!)).toBeGreaterThan(0.05);
	finish(all);
	near(rect(node).height, 0, 'closed', 0.5);
	near(rect(next()).top, open - full, 'closed, under the Field', 0.5);
});

/** The progress of the standard ease at `fraction` of its duration. */
function eased(fraction: number) {
	const easing = computed('transition-timing-function', 'var(--palta-ease-standard)');
	const probe = document.body.appendChild(document.createElement('div'));
	const animation = probe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, easing });
	animation.pause();
	animation.currentTime = 1000 * fraction;
	const value = Number(getComputedStyle(probe).opacity);
	animation.cancel();
	probe.remove();
	return value;
}

test('the row and its fade take the quick duration on the standard ease, and snap under reduced motion', async () => {
	const { rerender, unmount } = await render(FieldHarness, { quickDuration: '5000ms' });
	const node = row();
	near(rect(node).height, 0, 'closed', 0.5);
	await rerender({ error: 'Pick a window.' });
	const { height, all } = await transition(node);
	const fade = all.find(
		(animation) => animation instanceof CSSTransition && animation.transitionProperty === 'opacity'
	);
	expect(fade, 'the error line fades').toBeDefined();
	for (const animation of [height, fade!]) {
		expect(animation.effect?.getComputedTiming().duration).toBe(5000);
	}
	seek(all, 1);
	const full = rect(node).height;
	seek(all, 0.5);
	const progress = eased(0.5);
	near(rect(node).height, full * progress, 'the height at half time', 0.5);
	near(shown(live()), progress, 'the opacity at half time', 0.02);
	finish(all);
	await unmount();

	const { rerender: change } = await render(FieldHarness, { reducedMotion: true });
	await change({ error: 'Pick a window.' });
	expect(lasting(row(), { subtree: true }), 'opening').toEqual([]);
	near(rect(row()).bottom, rect(live()).bottom, 'open', 0.5);
	expect(shown(live()), 'shown').toBe(1);
	await change({ error: undefined });
	expect(lasting(row(), { subtree: true }), 'closing').toEqual([]);
	near(rect(row()).height, 0, 'closed', 0.5);
});
