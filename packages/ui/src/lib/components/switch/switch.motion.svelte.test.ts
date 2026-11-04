import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { frame, parkMouse } from '../shared.test.utils.js';
import { resolve, settle } from '../style.test.utils.js';
import SwitchHarness from './SwitchHarness.test.svelte';
import { edges, node, root } from './switch.test.utils.js';

/** The transitions of the thumb's edges, by edge. */
const thumb = (element: Element = root()) =>
	Object.fromEntries(
		element
			.getAnimations()
			.filter((animation): animation is CSSTransition => animation instanceof CSSTransition)
			.map((animation) => [animation.transitionProperty.replace('--palta-switch-', ''), animation])
	);

test('the thumb springs across, the leading edge sooner than the other, and the track fills', async () => {
	await render(SwitchHarness);
	// A pointer left over the switch would show the hover fill in place of the action.
	await parkMouse();

	node().click();
	await frame();
	const on = thumb();
	for (const animation of [on.start, on.end]) {
		expect(animation.effect!.getTiming().easing).toMatch(/^linear\(/);
	}
	expect(Number(on.end.effect!.getTiming().duration)).toBeLessThan(
		Number(on.start.effect!.getTiming().duration)
	);
	await settle(root());
	expect(edges()).toEqual([14, 26]);
	expect(getComputedStyle(node()).backgroundColor).toBe(
		resolve('var(--palta-color-action)', node())
	);

	node().click();
	await frame();
	const off = thumb();
	expect(Number(off.start.effect!.getTiming().duration)).toBeLessThan(
		Number(off.end.effect!.getTiming().duration)
	);
	await settle(root());
	expect(edges()).toEqual([0, 12]);
});

test('a toggle mid-travel turns the thumb back from where it is, with no jump', async () => {
	await render(SwitchHarness);
	const samples: { time: number; edges: number[] }[] = [];
	let sampling = true;
	const sample = (time: number) => {
		samples.push({ time, edges: edges() });
		if (sampling) requestAnimationFrame(sample);
	};

	node().click();
	requestAnimationFrame(sample);
	await expect.poll(() => edges()[1], { interval: 5 }).toBeGreaterThan(20);
	node().click();
	await frame();
	// The start edge keeps going toward on for a moment before it turns.
	const easing = thumb().start.effect!.getTiming().easing;
	expect(Number(/^linear\(\s*0[^,]*,\s*(-?[\d.]+)/.exec(easing ?? '')?.[1])).toBeLessThan(0);
	await settle(root());
	await frame();
	sampling = false;

	expect(edges()).toEqual([0, 12]);
	const turned = samples.findIndex(
		(entry, index) => index > 0 && entry.edges[1] < samples[index - 1].edges[1]
	);
	expect(turned).toBeGreaterThan(0);
	// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed.
	for (const edge of [0, 1]) {
		const steps = samples
			.slice(1)
			.map(
				(entry, index) =>
					Math.abs(entry.edges[edge] - samples[index].edges[edge]) *
					Math.min(1, 1000 / 60 / (entry.time - samples[index].time))
			);
		expect(Math.max(...steps)).toBeLessThan(5);
	}
});
