import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { finish, seek } from '../style.test.utils.js';
import CollapsibleHarness from './CollapsibleHarness.test.svelte';
import { content, height, trigger } from './collapsible.test.utils.js';

/** The height transition of the content, once it runs, and every animation on it, paused. */
async function transition(element: Element, after?: Animation) {
	const find = () =>
		element
			.getAnimations()
			.find(
				(animation) =>
					animation !== after &&
					animation instanceof CSSTransition &&
					animation.transitionProperty === 'grid-template-rows'
			);
	await expect.poll(find).toBeDefined();
	const all = element.getAnimations();
	for (const animation of all) animation.pause();
	return { height: find() as CSSTransition, all };
}

test('opening animates the height from zero to the content height, clipped, then lets it go', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s' });
	const node = content().element();
	(trigger().element() as HTMLElement).click();

	const opening = await transition(node);
	const full = node.scrollHeight;
	expect(full).toBeGreaterThan(0);
	await expect.element(content()).toHaveAttribute('data-animating');

	seek([opening.height], 0);
	expect(height(node)).toBe(0);
	expect(getComputedStyle(node).overflowY).toBe('hidden');
	seek([opening.height], 0.5);
	expect(height(node)).toBeGreaterThan(0);
	expect(height(node)).toBeLessThan(full);
	seek([opening.height], 1);
	expect(height(node)).toBeCloseTo(full, 1);

	finish(opening.all);
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(height(node)).toBeCloseTo(full, 1);
	// Open at rest, the content is not clipped.
	expect(getComputedStyle(node).overflowY).toBe('visible');
});

test('closing animates the height from where it is to zero, then hides the content', async () => {
	await render(CollapsibleHarness, { open: true, panelDuration: '10s' });
	const node = content().element();
	const full = height(node);
	(trigger().element() as HTMLElement).click();

	const closing = await transition(node);
	expect(node.getAttribute('data-state')).toBe('closed');
	expect(node.hasAttribute('hidden')).toBe(false);
	seek([closing.height], 0);
	expect(height(node)).toBeCloseTo(full, 1);
	seek([closing.height], 0.5);
	expect(height(node)).toBeGreaterThan(0);
	expect(height(node)).toBeLessThan(full);

	finish(closing.all);
	await expect.element(content()).toHaveAttribute('hidden');
	await expect.element(content()).not.toHaveAttribute('data-animating');
	await expect.element(content()).not.toBeVisible();
});

test('child margins stay inside the content, so its height holds when the animation ends', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s', list: true });
	const root = page.getByTestId('root').element();
	const node = content().element();
	const list = node.querySelector('ul');
	if (!list) throw new Error('the harness renders no list');
	expect(parseFloat(getComputedStyle(list).marginBlockEnd)).toBeGreaterThan(0);

	(trigger().element() as HTMLElement).click();
	const opening = await transition(node);
	seek([opening.height], 1);
	const full = root.getBoundingClientRect().height;
	finish(opening.all);
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(root.getBoundingClientRect().height).toBeCloseTo(full, 1);

	const top = list.getBoundingClientRect().top;
	(trigger().element() as HTMLElement).click();
	const closing = await transition(node);
	seek([closing.height], 0);
	expect(list.getBoundingClientRect().top).toBeCloseTo(top, 1);
	finish(closing.all);
});

test('closing during the opening animation continues from the current height', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s' });
	const node = content().element();
	const button = trigger().element() as HTMLElement;
	button.click();

	const opening = await transition(node);
	seek([opening.height], 0.3);
	const midway = height(node);
	expect(midway).toBeGreaterThan(0);

	button.click();
	const closing = await transition(node, opening.height);
	seek([closing.height], 0);
	expect(height(node)).toBeCloseTo(midway, 1);

	finish(closing.all);
	await expect.element(content()).not.toBeVisible();
	await expect.element(content()).toHaveAttribute('hidden');
});

/** Moves paused animations `time` ms past their start, finishing the ones that end by then. */
function advance(animations: Animation[], time: number) {
	for (const animation of animations) {
		if (Number(animation.effect?.getComputedTiming().endTime) <= time) animation.finish();
		else animation.currentTime = time;
	}
}

test('a close that turns an open around ends with its shorter height animation', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s' });
	const node = content().element();
	const button = trigger().element() as HTMLElement;
	button.click();

	const opening = await transition(node);
	seek([opening.height], 0.3);
	button.click();
	const closing = await transition(node, opening.height);
	const time = Number(closing.height.effect?.getComputedTiming().duration);
	expect(time).toBeLessThan(10000);
	await expect.element(content()).toHaveAttribute('data-animating');

	advance(closing.all, time);
	expect(height(node)).toBe(0);
	await expect.element(content()).not.toHaveAttribute('data-animating');
	await expect.element(content()).toHaveAttribute('hidden');
});

test('an open that turns a close around settles, unclipped, with its shorter height animation', async () => {
	await render(CollapsibleHarness, { open: true, panelDuration: '10s' });
	const node = content().element();
	const full = height(node);
	const button = trigger().element() as HTMLElement;
	button.click();

	const closing = await transition(node);
	seek([closing.height], 0.3);
	button.click();
	const opening = await transition(node, closing.height);
	const time = Number(opening.height.effect?.getComputedTiming().duration);
	expect(time).toBeLessThan(10000);
	await expect.element(content()).toHaveAttribute('data-animating');
	expect(getComputedStyle(node).overflowY).toBe('hidden');

	advance(opening.all, time);
	expect(height(node)).toBeCloseTo(full, 1);
	await expect.element(content()).not.toHaveAttribute('data-animating');
	await expect.element(content()).toHaveAttribute('data-settled');
	expect(getComputedStyle(node).overflowY).toBe('visible');
});

test('duration and easing set the height animation in both directions', async () => {
	await render(CollapsibleHarness, { duration: 5000, easing: 'linear' });
	const node = content().element();
	const timing = (animation: Animation) => animation.effect?.getComputedTiming();

	(trigger().element() as HTMLElement).click();
	const opening = await transition(node);
	expect(timing(opening.height)?.duration).toBe(5000);
	expect(timing(opening.height)?.easing).toBe('linear');
	finish(opening.all);
	await expect.element(content()).not.toHaveAttribute('data-animating');

	(trigger().element() as HTMLElement).click();
	const closing = await transition(node);
	expect(timing(closing.height)?.duration).toBe(5000);
	expect(timing(closing.height)?.easing).toBe('linear');
	finish(closing.all);
	await expect.element(content()).not.toBeVisible();
	await expect.element(content()).toHaveAttribute('hidden');
});
