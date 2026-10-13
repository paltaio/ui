import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import CollapsibleHarness from './CollapsibleHarness.test.svelte';
import { content, height, trigger } from './collapsible.test.utils.js';

/** The running height transition of the content, once the component has started it. */
async function transition(element: Element) {
	await expect.poll(() => element.getAnimations().length).toBe(1);
	const [animation] = element.getAnimations();
	animation.pause();
	return animation;
}

/** Puts a paused transition at a fraction of its duration. */
function seek(animation: Animation, fraction: number) {
	const duration = Number(animation.effect?.getComputedTiming().duration);
	animation.currentTime = duration * fraction;
}

test('opening animates the height from zero to the measured height, then lets it go', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s' });
	const node = content().element();
	(trigger().element() as HTMLElement).click();

	const animation = await transition(node);
	const full = node.scrollHeight;
	expect(full).toBeGreaterThan(0);
	expect(node.hasAttribute('data-animating')).toBe(true);

	seek(animation, 0);
	expect(height(node)).toBe(0);
	seek(animation, 0.5);
	expect(height(node)).toBeGreaterThan(0);
	expect(height(node)).toBeLessThan(full);
	seek(animation, 1);
	expect(height(node)).toBeCloseTo(full, 1);

	animation.finish();
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(height(node)).toBeCloseTo(full, 1);
});

test('closing animates the height from where it is to zero, then hides the content', async () => {
	await render(CollapsibleHarness, { open: true, panelDuration: '10s' });
	const node = content().element();
	const full = height(node);
	(trigger().element() as HTMLElement).click();

	const animation = await transition(node);
	expect(node.getAttribute('data-state')).toBe('closed');
	expect(node.hasAttribute('hidden')).toBe(false);
	seek(animation, 0);
	expect(height(node)).toBeCloseTo(full, 1);
	seek(animation, 0.5);
	expect(height(node)).toBeGreaterThan(0);
	expect(height(node)).toBeLessThan(full);

	animation.finish();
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
	seek(opening, 1);
	const full = root.getBoundingClientRect().height;
	opening.finish();
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(root.getBoundingClientRect().height).toBeCloseTo(full, 1);

	const top = list.getBoundingClientRect().top;
	(trigger().element() as HTMLElement).click();
	const closing = await transition(node);
	seek(closing, 0);
	expect(list.getBoundingClientRect().top).toBeCloseTo(top, 1);
	closing.finish();
});

test('closing during the opening animation continues from the current height', async () => {
	await render(CollapsibleHarness, { panelDuration: '10s' });
	const node = content().element();
	const button = trigger().element() as HTMLElement;
	button.click();

	const opening = await transition(node);
	seek(opening, 0.3);
	const midway = height(node);
	expect(midway).toBeGreaterThan(0);

	button.click();
	await expect.poll(() => node.getAnimations()[0]).not.toBe(opening);
	const closing = await transition(node);
	seek(closing, 0);
	expect(height(node)).toBeCloseTo(midway, 1);

	closing.finish();
	await expect.element(content()).not.toBeVisible();
});

test('duration and easing set the height animation in both directions', async () => {
	await render(CollapsibleHarness, { duration: 5000, easing: 'linear' });
	const node = content().element();
	const timing = (animation: Animation) => animation.effect?.getComputedTiming();

	(trigger().element() as HTMLElement).click();
	const opening = await transition(node);
	expect(timing(opening)?.duration).toBe(5000);
	expect(timing(opening)?.easing).toBe('linear');
	opening.finish();
	await expect.element(content()).not.toHaveAttribute('data-animating');

	(trigger().element() as HTMLElement).click();
	const closing = await transition(node);
	expect(timing(closing)?.duration).toBe(5000);
	expect(timing(closing)?.easing).toBe('linear');
	closing.finish();
	await expect.element(content()).not.toBeVisible();
});
