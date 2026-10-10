import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import CollapsibleHarness from './CollapsibleHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Retention' });
const content = () => page.getByTestId('content');
const inside = () => page.getByRole('button', { name: 'Change retention' });
const state = () => page.getByTestId('state');

/** Whether the engine knows `hidden="until-found"` and fires `beforematch`. */
const untilFound = 'onbeforematch' in document.body;

/** Moves focus into the harness from its first field, so Tab starts from a known place. */
async function focusTrigger() {
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(trigger()).toHaveFocus();
}

const height = (element: Element) => parseFloat(getComputedStyle(element).height);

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

test('wires the trigger to the content and renders closed content hidden', async () => {
	await render(CollapsibleHarness);
	const node = content().element();

	expect(node.id).not.toBe('');
	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('aria-controls', node.id);
	await expect.element(trigger()).toHaveAttribute('data-slot', 'collapsible-trigger');
	await expect.element(trigger()).toHaveAttribute('data-state', 'closed');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-slot', 'collapsible');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-state', 'closed');
	await expect.element(content()).toHaveAttribute('data-slot', 'collapsible-content');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.element(content()).not.toBeVisible();
	expect(node.getAttribute('hidden')).toBe(untilFound ? 'until-found' : '');
	expect(node.getBoundingClientRect().height).toBe(0);
});

test('a click opens and closes the content, and reports each change', async () => {
	const onOpenChange = vi.fn();
	await render(CollapsibleHarness, { onOpenChange });

	await trigger().click();
	await expect.element(content()).toBeVisible();
	await expect.element(content()).not.toHaveAttribute('hidden');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('data-state', 'open');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-state', 'open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);

	await trigger().click();
	await expect.element(content()).not.toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	expect(onOpenChange).toHaveBeenCalledTimes(2);
});

test('Enter and Space on the focused trigger toggle the content', async () => {
	await render(CollapsibleHarness);
	await focusTrigger();

	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toBeVisible();
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeVisible();
	await userEvent.keyboard(' ');
	await expect.element(content()).toBeVisible();
	await userEvent.keyboard(' ');
	await expect.element(content()).not.toBeVisible();
	await expect.element(trigger()).toHaveFocus();
});

test('open is bindable both ways, and a change from outside reports nothing', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(CollapsibleHarness, { onOpenChange });

	await trigger().click();
	await expect.element(state()).toHaveTextContent('Open');

	await rerender({ open: false });
	await expect.element(content()).not.toBeVisible();
	await expect.element(state()).toHaveTextContent('Closed');
	await rerender({ open: true });
	await expect.element(content()).toBeVisible();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('closed content is out of the tab order, open content is in it', async () => {
	await render(CollapsibleHarness);
	await focusTrigger();

	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();

	await trigger().click();
	await expect.element(content()).toBeVisible();
	await userEvent.tab();
	await expect.element(inside()).toHaveFocus();
});

test('disabled keeps the state, marks every part, and hides closed content from page search', async () => {
	await render(CollapsibleHarness, { disabled: true });
	const node = content().element();

	await expect.element(trigger()).toBeDisabled();
	await expect.element(trigger()).toHaveAttribute('data-disabled', '');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-disabled', '');
	await expect.element(content()).toHaveAttribute('data-disabled', '');
	expect(node.getAttribute('hidden')).toBe('');

	await trigger().click({ force: true });
	node.dispatchEvent(new Event('beforematch', { bubbles: true }));
	await expect.element(content()).not.toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
});

test('disabled content that is open stays open', async () => {
	await render(CollapsibleHarness, { disabled: true, open: true });

	await expect.element(content()).toBeVisible();
	await trigger().click({ force: true });
	await expect.element(content()).toBeVisible();
});

test('page search opens closed content at once, through beforematch', async () => {
	const onOpenChange = vi.fn();
	await render(CollapsibleHarness, { onOpenChange, panelDuration: '10s' });
	const node = content().element();

	// Where `window.find` does not reveal the match, do what page search does: fire beforematch on
	// the hidden ancestor of the match, then remove `hidden`.
	const find = (window as { find?: (text: string) => boolean }).find;
	find?.call(window, 'Weekly snapshots');
	getSelection()?.removeAllRanges();
	if (node.hasAttribute('hidden')) {
		node.dispatchEvent(new Event('beforematch', { bubbles: true }));
		node.removeAttribute('hidden');
	}

	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
	expect(node.hasAttribute('data-animating')).toBe(false);
	expect(node.getAnimations()).toEqual([]);
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('with hiddenUntilFound={false} closed content is not in the DOM', async () => {
	await render(CollapsibleHarness, { hiddenUntilFound: false });

	expect(content().query()).toBeNull();
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');

	await trigger().click();
	await expect.element(content()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);

	await trigger().click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');
});

test('content that starts open renders at full height without animating', async () => {
	await render(CollapsibleHarness, { open: true, panelDuration: '10s' });
	const node = content().element();

	await expect.element(content()).toBeVisible();
	expect(node.hasAttribute('data-animating')).toBe(false);
	expect(node.getAnimations()).toEqual([]);
	expect(height(node)).toBeCloseTo(node.scrollHeight, 0);
});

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

test('reduced motion opens at once even with a duration set', async () => {
	await render(CollapsibleHarness, { duration: 5000, reducedMotion: true });
	const node = content().element();

	(trigger().element() as HTMLElement).click();
	await expect.element(content()).toBeVisible();
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(node.getAnimations()).toEqual([]);
});

test('a Button from the child snippet is the trigger', async () => {
	await render(CollapsibleHarness, { button: true });
	const node = trigger().element();

	expect(node.getAttribute('data-slot')).toBe('button');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);

	await trigger().click();
	await expect.element(content()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('data-state', 'open');
	await focusTrigger();
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeVisible();
});

test('a click that its handler prevents, or on a loading Button, does not toggle', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(CollapsibleHarness, {
		onOpenChange,
		triggerClick: (event: MouseEvent) => event.preventDefault()
	});

	await trigger().click();
	expect(onOpenChange).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('Closed');

	await rerender({ button: true, loading: true });
	(trigger().element() as HTMLElement).click();
	expect(onOpenChange).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('Closed');

	await rerender({ loading: false });
	await trigger().click();
	await expect.element(state()).toHaveTextContent('Open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('closed and open, with the default trigger and a Button, have no axe violations', async () => {
	for (const button of [false, true]) {
		const { container, unmount } = await render(CollapsibleHarness, { button });
		const closed = await axe.run(container);
		expect(closed.violations).toEqual([]);

		await trigger().click();
		await expect.element(content()).toBeVisible();
		const open = await axe.run(container);
		expect(open.violations).toEqual([]);

		const contrast = await axe.run(trigger().element(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});
