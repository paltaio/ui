import { afterEach, expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chevron, collapse, item, part, row, wait } from './tree.test.utils.js';
import TreeHarness from './TreeHarness.test.svelte';

// Parks the mouse away from the tree, so no row starts the next test hovered.
afterEach(async () => {
	const start = page.getByRole('textbox', { name: 'Start' });
	if (start.query()) await start.hover({ force: true });
});

test('opening animates the height and opacity of the children', async () => {
	await render(TreeHarness, { panelDuration: '10s' });
	await userEvent.click(chevron('docs'));
	const node = collapse('docs');

	await expect.poll(() => node.getAnimations().length).toBe(2);
	const animations = node.getAnimations() as CSSTransition[];
	expect(animations.map((animation) => animation.transitionProperty).sort()).toEqual([
		'height',
		'opacity'
	]);
	for (const animation of animations) {
		animation.pause();
		animation.currentTime = 5000;
	}
	const opacity = Number(getComputedStyle(node).opacity);
	expect(opacity).toBeGreaterThan(0);
	expect(opacity).toBeLessThan(1);
	for (const animation of animations) animation.finish();
	await expect.element(item('guide.md')).toBeVisible();
});

const frame = () => new Promise<number>((done) => requestAnimationFrame(done));
const remote = ['a', 'b', 'c'].map((name) => ({ value: `remote/${name}`, label: `${name}.txt` }));

/** Samples the top of the row below the lazy parent each frame until `stop`. */
function track() {
	const node = row('README.md');
	const samples = [{ top: node.getBoundingClientRect().top, time: performance.now() }];
	let sampling = true;
	const sample = () => {
		if (!sampling) return;
		samples.push({ top: node.getBoundingClientRect().top, time: performance.now() });
		requestAnimationFrame(sample);
	};
	requestAnimationFrame(sample);
	return {
		stop() {
			sampling = false;
			return samples;
		}
	};
}

/** Expects the row below to have moved down more than a row, a few pixels a frame, to its place. */
function expectSmooth(samples: { top: number; time: number }[]) {
	// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed, so a browser
	// that draws fewer frames under load does not read as a jump.
	const steps = samples
		.slice(1)
		.map(
			(sample, index) =>
				Math.abs(sample.top - samples[index].top) *
				Math.min(1, 1000 / 60 / (sample.time - samples[index].time))
		);
	const end = samples[samples.length - 1].top;
	expect(end - samples[0].top).toBeGreaterThan(row('README.md').getBoundingClientRect().height);
	expect(Math.max(...steps)).toBeLessThanOrEqual(6);
	expect(end).toBeCloseTo(row('README.md').getBoundingClientRect().top, 1);
}

/** The height the growth of the group starts from. */
function growsFrom(group: HTMLElement) {
	const height = group
		.getAnimations()
		.map((animation) => (animation.effect as KeyframeEffect).getKeyframes()[0])
		.find((keyframe) => 'height' in keyframe);
	return height?.height;
}

test('children that arrive in an open parent grow from closed and fade in', async () => {
	const props = { expanded: ['remote'], panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	const group = part('remote', 'tree-group');
	expect(group.getBoundingClientRect().height).toBe(0);

	const motion = track();
	await rerender({ ...props, remote });
	await expect.poll(() => group.getAnimations().length).toBe(2);
	expect(growsFrom(group)).toBe('0px');
	await expect.poll(() => Number(getComputedStyle(group).opacity)).toBeGreaterThan(0.2);
	expect(getComputedStyle(group).overflow).toBe('hidden');
	await expect.poll(() => group.getAnimations().length, { timeout: 4000 }).toBe(0);
	await frame();
	expectSmooth(motion.stop());
	expect(group.getAttribute('style')).toBeNull();
});

test('children that load while the parent opens grow from closed once the open ends', async () => {
	const props = { panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);
	const group = part('remote', 'tree-group');

	const motion = track();
	await userEvent.click(chevron('remote'));
	await expect.element(item('remote').getByRole('status')).toBeInTheDocument();
	await wait(100);
	await rerender({ ...props, expanded: ['remote'], remote });
	await expect.element(item('a.txt')).toBeInTheDocument();
	await frame();
	expect(collapse('remote').hasAttribute('data-animating')).toBe(true);
	expect(group.getAnimations()).toEqual([]);
	await expect.poll(() => group.getAnimations().length, { timeout: 4000 }).toBe(2);
	expect(collapse('remote').hasAttribute('data-animating')).toBe(false);
	expect(growsFrom(group)).toBe('0px');
	await expect.poll(() => group.getAnimations().length, { timeout: 5000 }).toBe(0);
	await frame();
	expectSmooth(motion.stop());
	expect(group.getAttribute('style')).toBeNull();
});

test('loading again or closing the parent stops the growth at once', async () => {
	const props = { expanded: ['remote'], panelDuration: '10s', remote, remoteLoading: false };
	const { rerender } = await render(TreeHarness, { ...props, remoteLoading: true });
	const group = part('remote', 'tree-group');

	await rerender(props);
	await expect.poll(() => group.getAnimations().length).toBe(2);
	await rerender({ ...props, remoteLoading: true });
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	expect(group.getAnimations()).toEqual([]);
	expect(group.getBoundingClientRect().height).toBe(0);

	await rerender(props);
	await expect.poll(() => group.getAnimations().length).toBe(2);
	await userEvent.click(chevron('remote'));
	await expect.poll(() => group.getAnimations()).toEqual([]);
	expect(group.getAttribute('style')).toBeNull();
});

test('a lazy parent that mounts open with its children shows them at once, without growing', async () => {
	await render(TreeHarness, { expanded: ['remote'], remote, panelDuration: '2000ms' });
	await expect.element(item('c.txt')).toBeVisible();
	await frame();
	await frame();
	expect(collapse('remote').getAnimations({ subtree: true })).toEqual([]);
	await expect.element(item('remote')).not.toHaveAttribute('aria-busy');
});

test('under reduced motion children that arrive in an open parent show at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	for (const media of [false, true]) {
		await commands.emulateReducedMotion(media);
		const props = { expanded: ['remote'], panelDuration: '1000ms', reducedMotion: !media };
		const { rerender, unmount } = await render(TreeHarness, props);
		await expect.element(item('remote').getByRole('status')).toBeVisible();

		await rerender({ ...props, remote });
		await expect.element(item('c.txt')).toBeVisible();
		await frame();
		expect(part('remote', 'tree-group').getAnimations()).toEqual([]);
		await unmount();
	}
});
