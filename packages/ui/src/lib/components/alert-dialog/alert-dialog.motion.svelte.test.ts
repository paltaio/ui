import { expect, test, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AlertDialogHarness from './AlertDialogHarness.test.svelte';
import { action, content, trigger } from './alert-dialog.test.utils.js';

/** The animations of the dialog and its backdrop, without those of elements inside it. */
const own = (node: HTMLDialogElement) =>
	node
		.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.target === node);

/** Ends the animations of the dialog and its backdrop, once the dialog started them. */
async function finish(node: HTMLDialogElement) {
	await expect.poll(() => own(node).length).toBe(2);
	for (const animation of own(node)) animation.finish();
}

test('a closing dialog takes no input until it opens again', async () => {
	const onAction = vi.fn();
	const { rerender } = await render(AlertDialogHarness, { onAction, duration: 10000 });
	await trigger().click();
	const node = content().element() as HTMLDialogElement;
	await finish(node);

	await userEvent.tab();
	await expect.element(action()).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await userEvent.keyboard('{Enter}');
	await commands.mouse({ to: { selector: action().selector, x: 0.5, y: 0.5 }, button: 'down' });
	await commands.mouse({ button: 'up' });
	expect(onAction).toHaveBeenCalledOnce();

	await rerender({ open: true });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(action()).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	expect(onAction).toHaveBeenCalledTimes(2);

	await finish(node);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});
