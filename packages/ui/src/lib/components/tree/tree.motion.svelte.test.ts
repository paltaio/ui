import { afterEach, expect, onTestFinished, test } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, hoverStart, wait } from '../shared.test.utils.js';
import { lasting, transitions } from '../style.test.utils.js';
import { chevron, collapse, item, part, row } from './tree.test.utils.js';
import TreeHarness from './TreeHarness.test.svelte';

// Parks the mouse away from the tree, so no row starts the next test hovered.
afterEach(hoverStart);

test('opening animates the height and opacity of the children', async () => {
	await render(TreeHarness, { panelDuration: '10s' });
	await userEvent.click(chevron('docs'));
	const node = collapse('docs');

	await expect.poll(() => transitions(node).length).toBeGreaterThan(0);
	const animations = node.getAnimations();
	for (const animation of animations) {
		animation.pause();
		animation.currentTime = 5000;
	}
	const opacity = Number(getComputedStyle(node).opacity);
	const height = node.getBoundingClientRect().height;
	expect(opacity).toBeGreaterThan(0);
	expect(opacity).toBeLessThan(1);
	expect(height).toBeGreaterThan(0);
	for (const animation of animations) animation.finish();
	await expect.element(item('guide.md')).toBeVisible();
	expect(height).toBeLessThan(node.getBoundingClientRect().height);
});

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

/** Expects the children of `name` to open with transitions that fade them in and then end. */
async function expectOpening(name: string) {
	const node = collapse(name);
	await expect.poll(() => transitions(node).length).toBeGreaterThan(0);
	expect(node.getAttribute('data-state')).toBe('open');
	await expect.poll(() => Number(getComputedStyle(node).opacity)).toBeGreaterThan(0.2);
	await expect.poll(() => transitions(node).length, { timeout: 4000 }).toBe(0);
}

test('children that arrive in an open parent open from closed and fade in', async () => {
	const props = { expanded: ['remote'], panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	expect(collapse('remote').getAttribute('data-state')).toBe('closed');
	expect(collapse('remote').getBoundingClientRect().height).toBe(0);

	const motion = track();
	await rerender({ ...props, remote });
	await expectOpening('remote');
	await frame();
	expectSmooth(motion.stop());
});

test('a parent opened before its children load stays closed until they render', async () => {
	const props = { panelDuration: '2000ms' };
	const { rerender } = await render(TreeHarness, props);

	const motion = track();
	await userEvent.click(chevron('remote'));
	await expect.element(item('remote').getByRole('status')).toBeInTheDocument();
	await expect.element(item('remote')).toHaveAttribute('aria-expanded', 'true');
	await wait(100);
	expect(collapse('remote').getAttribute('data-state')).toBe('closed');
	expect(collapse('remote').getAnimations()).toEqual([]);
	expect(collapse('remote').getBoundingClientRect().height).toBe(0);

	await rerender({ ...props, expanded: ['remote'], remote });
	await expect.element(item('a.txt')).toBeInTheDocument();
	await expectOpening('remote');
	await frame();
	expectSmooth(motion.stop());
});

test('loading again takes the children away at once', async () => {
	const props = { expanded: ['remote'], panelDuration: '10s', remote, remoteLoading: false };
	const { rerender } = await render(TreeHarness, { ...props, remoteLoading: true });
	const group = part('remote', 'tree-group');

	await rerender(props);
	await expect.poll(() => transitions(collapse('remote')).length).toBeGreaterThan(0);
	await rerender({ ...props, remoteLoading: true });
	await expect.element(item('remote').getByRole('status')).toBeVisible();
	expect(collapse('remote').getAttribute('data-state')).toBe('closed');
	expect(group.getBoundingClientRect().height).toBe(0);
	await expect.element(item('a.txt')).not.toBeInTheDocument();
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
		expect(lasting(collapse('remote'), { subtree: true })).toEqual([]);
		await unmount();
	}
});
