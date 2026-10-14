import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { lasting } from '../style.test.utils.js';
import CollapsibleGuarded from './CollapsibleGuarded.test.svelte';
import CollapsibleHarness from './CollapsibleHarness.test.svelte';
import { content, height, trigger } from './collapsible.test.utils.js';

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

test('a function binding on open can refuse a change, and the content stays as the parent has it', async () => {
	const { rerender } = await render(CollapsibleGuarded);

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(page.getByTestId('root')).toHaveAttribute('data-state', 'closed');
	await expect.element(content()).not.toBeVisible();
	await expect.element(state()).toHaveTextContent('Closed');

	await rerender({ accept: true });
	await trigger().click();
	await expect.element(state()).toHaveTextContent('Open');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();

	await rerender({ accept: false });
	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
	await expect.element(state()).toHaveTextContent('Open');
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

test('reduced motion opens at once even with a duration set', async () => {
	await render(CollapsibleHarness, { duration: 5000, reducedMotion: true });
	const node = content().element();

	(trigger().element() as HTMLElement).click();
	await expect.element(content()).toBeVisible();
	await expect.element(content()).not.toHaveAttribute('data-animating');
	expect(lasting(node)).toEqual([]);
});

test('at 0 ms every open settles and every close hides the content or removes it', async () => {
	for (const timing of [{ reducedMotion: true }, { panelDuration: '10s', duration: 0 }]) {
		for (const hiddenUntilFound of [true, false]) {
			const { unmount } = await render(CollapsibleHarness, { ...timing, hiddenUntilFound });
			for (let cycle = 0; cycle < 3; cycle++) {
				await trigger().click();
				await expect.element(content()).toHaveAttribute('data-settled');
				await trigger().click();
				if (hiddenUntilFound) await expect.element(content()).toHaveAttribute('hidden');
				else await expect.element(content()).not.toBeInTheDocument();
			}
			await unmount();
		}
	}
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
