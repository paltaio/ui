import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AlertDialogHarness from './AlertDialogHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Delete', exact: true });
const content = () => page.getByTestId('content');
const cancel = () => page.getByRole('button', { name: 'Keep it' });
const action = () => page.getByRole('button', { name: 'Delete snapshot' });
const state = () => page.getByTestId('state');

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

test('the trigger opens an alertdialog named and described by its parts, with Cancel focused', async () => {
	const onOpenChange = vi.fn();
	await render(AlertDialogHarness, { onOpenChange });

	await expect.element(trigger()).toHaveAttribute('data-slot', 'alert-dialog-trigger');
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await trigger().click();
	const modal = page.getByRole('alertdialog');
	await expect.element(modal).toBeVisible();
	await expect.element(modal).toHaveAccessibleName('Delete the snapshot?');
	await expect
		.element(modal)
		.toHaveAccessibleDescription('The snapshot and its 3 backups are removed.');
	expect((content().element() as HTMLDialogElement).matches(':modal')).toBe(true);
	await expect.element(content()).toHaveAttribute('data-slot', 'alert-dialog-content');
	await expect.element(cancel()).toHaveFocus();
	await expect.element(cancel()).toHaveAttribute('data-slot', 'alert-dialog-cancel');
	await expect.element(action()).toHaveAttribute('data-slot', 'alert-dialog-action');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('a press on the backdrop keeps it open, Escape closes it', async () => {
	const onOpenChange = vi.fn();
	await render(AlertDialogHarness, { onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: { selector: content().selector, x: 0.5, y: -0.25 }, button: 'down' });
	await commands.mouse({ button: 'up' });
	await expect.element(content()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	await expect.element(trigger()).toHaveFocus();
});

test('with escapeKeydownBehavior="ignore" Escape keeps it open', async () => {
	const onOpenChange = vi.fn();
	await render(AlertDialogHarness, { escapeKeydownBehavior: 'ignore', onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	expect((content().element() as HTMLDialogElement).open).toBe(true);
	await expect.element(state()).toHaveTextContent('Open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('Cancel closes without the action', async () => {
	const onAction = vi.fn();
	await render(AlertDialogHarness, { onAction });
	await trigger().click();

	await cancel().click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onAction).not.toHaveBeenCalled();
	await expect.element(trigger()).toHaveFocus();
});

test('Action runs its click handler, then closes', async () => {
	const onAction = vi.fn();
	const onOpenChange = vi.fn();
	await render(AlertDialogHarness, { onAction, onOpenChange });
	await trigger().click();

	await action().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onAction).toHaveBeenCalledOnce();
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
});

test('an Action handler that prevents the default keeps the dialog open', async () => {
	const onAction = vi.fn();
	const { rerender } = await render(AlertDialogHarness, { onAction, keepOpen: true });
	await trigger().click();

	await action().click();
	expect(onAction).toHaveBeenCalledOnce();
	await expect.element(content()).toBeVisible();
	await expect.element(state()).toHaveTextContent('Open');

	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
});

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

test('Buttons from the child snippets are the trigger, Cancel, and Action', async () => {
	const onAction = vi.fn();
	await render(AlertDialogHarness, { button: true, onAction });

	await expect.element(trigger()).toHaveAttribute('data-slot', 'button');
	await trigger().click();
	await expect.element(cancel()).toHaveFocus();
	await expect.element(cancel()).toHaveAttribute('data-slot', 'button');
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(onAction).not.toHaveBeenCalled();

	await trigger().click();
	await action().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onAction).toHaveBeenCalledOnce();
});

test('warns in development without a title or a description', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { unmount } = await render(AlertDialogHarness, { open: true });
	await expect.element(content()).toBeVisible();
	await expect.element(page.getByRole('alertdialog')).toHaveAccessibleName('Delete the snapshot?');
	await unmount();
	expect(warn).not.toHaveBeenCalled();

	await render(AlertDialogHarness, { open: true, title: false, description: false });
	await expect.poll(() => warn.mock.calls.length).toBe(2);
	expect(warn.mock.calls.map(([message]) => message)).toEqual([
		expect.stringContaining('add an AlertDialog.Title'),
		expect.stringContaining('add an AlertDialog.Description')
	]);
});

test('an open alert dialog has no axe violations, contrast included', async () => {
	for (const button of [false, true]) {
		const { container, unmount } = await render(AlertDialogHarness, { button, open: true });
		const node = content().element();
		await expect.element(content()).toBeVisible();

		const results = await axe.run(container);
		expect(results.violations).toEqual([]);
		// Button contrast, gradients included, is covered by the Button tests.
		const text = node.querySelectorAll('[data-slot^="alert-dialog-"]:is(h2, p)');
		expect(text).toHaveLength(2);
		const contrast = await axe.run({ include: [...text] }, { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});
