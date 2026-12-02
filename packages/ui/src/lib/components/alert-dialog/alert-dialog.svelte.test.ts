import axe from 'axe-core';
import type { Component } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { wrapsPretty } from '../style.test.utils.js';
import AlertDialogHarness from './AlertDialogHarness.test.svelte';
import * as AlertDialog from './index.js';
import { action, content, trigger } from './alert-dialog.test.utils.js';

const cancel = () => page.getByRole('button', { name: 'Keep it' });
const state = () => page.getByTestId('state');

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

test('a header, a body and a footer render in that order inside the content, which stays named and described with Cancel focused', async () => {
	await render(AlertDialogHarness, { parts: true });
	await trigger().click();
	const modal = page.getByRole('alertdialog');
	await expect.element(modal).toBeVisible();
	const node = content().element();
	expect(node.getAttribute('data-parts')).toBe('header body footer');
	const regions = [
		...node.querySelectorAll(
			':scope > :is(.palta-dialog-header, .palta-dialog-body, .palta-dialog-footer)'
		)
	];
	expect(regions.map((region) => region.getAttribute('data-slot'))).toEqual([
		'dialog-header',
		'dialog-body',
		'dialog-footer'
	]);
	expect(regions[2].contains(cancel().element()), 'Cancel in the footer').toBe(true);
	expect(regions[2].contains(action().element()), 'Action in the footer').toBe(true);
	await expect.element(modal).toHaveAccessibleName('Delete the snapshot?');
	await expect
		.element(modal)
		.toHaveAccessibleDescription('The snapshot and its 3 backups are removed.');
	await expect.element(cancel()).toHaveFocus();
});

test('a paragraph in the body takes text-wrap pretty, or balance where pretty is missing, and keeps a nowrap set on it', async () => {
	await render(AlertDialogHarness, { parts: true, keepLine: true });
	await trigger().click();
	await expect.element(page.getByRole('alertdialog')).toBeVisible();
	const line = content().element().querySelector('.keep-line');

	expect(line && getComputedStyle(line).getPropertyValue('text-wrap-mode')).toBe('nowrap');
	wrapsPretty({ paragraph: line });
});

test('Cancel has focus on open when the Action comes first', async () => {
	await render(AlertDialogHarness, { actionFirst: true });
	await trigger().click();
	await expect.element(content()).toBeVisible();
	await expect.element(cancel()).toHaveFocus();
});

test('a press on the backdrop keeps it open, Escape closes it', async () => {
	const onOpenChange = vi.fn();
	await render(AlertDialogHarness, { onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: { selector: content().selector, x: 0.5, y: -0.25 }, button: 'down' });
	await commands.mouse({ button: 'up' });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	expect(onOpenChange.mock.calls).toEqual([[true]]);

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

test('AlertDialog.Content passes onCloseAutoFocus on', async () => {
	const onCloseAutoFocus = vi.fn();
	await render(AlertDialogHarness, { onCloseAutoFocus });
	await trigger().click();

	await cancel().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onCloseAutoFocus).toHaveBeenCalled();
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

test('a part outside AlertDialog.Root throws an error that names it as an AlertDialog part', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	const parts: Record<string, Component> = {
		Trigger: AlertDialog.Trigger,
		Content: AlertDialog.Content,
		Title: AlertDialog.Title,
		Description: AlertDialog.Description
	};
	for (const [name, part] of Object.entries(parts)) {
		await expect(async () => render(part)).rejects.toThrow(`AlertDialog.${name}`);
	}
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
