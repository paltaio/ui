import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import FileTriggerHarness from './FileTriggerHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Attach files' });
const input = () => document.querySelector<HTMLInputElement>('[data-slot="file-trigger-input"]')!;

const names = (callback: { mock: { calls: File[][][] } }) =>
	callback.mock.calls.map(([files]) => files.map((file) => file.name));

const png = () => new File(['png'], 'screenshot.png', { type: 'image/png' });
const log = () => new File(['log'], 'build.log', { type: 'text/plain' });

/** Puts files on the input as a pick does, and fires its change event. */
function pick(...files: File[]) {
	const data = new DataTransfer();
	for (const file of files) data.items.add(file);
	input().files = data.files;
	input().dispatchEvent(new Event('change', { bubbles: true }));
}

/** Stops the input from opening the real picker and counts the attempts. */
const spyPicker = () => vi.spyOn(input(), 'click').mockImplementation(() => {});

test('renders a button that opens the picker of a hidden file input', async () => {
	await render(FileTriggerHarness, { onFiles: () => {} });
	const opened = spyPicker();

	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('data-slot', 'file-trigger');
	expect(input().type).toBe('file');
	expect(input().hidden).toBe(true);
	expect(input().multiple).toBe(true);

	await trigger().click();
	expect(opened).toHaveBeenCalledOnce();
});

test('a change forwards the picked files, and picking the same file again fires again', async () => {
	const onFiles = vi.fn();
	await render(FileTriggerHarness, { onFiles });
	const file = png();

	pick(file);
	expect(input().value).toBe('');
	pick(file);
	expect(names(onFiles)).toEqual([['screenshot.png'], ['screenshot.png']]);
});

test('accept goes on the input, and rejected files go to onReject only', async () => {
	const onFiles = vi.fn();
	const onReject = vi.fn();
	await render(FileTriggerHarness, { onFiles, onReject, accept: 'image/png' });

	expect(input().accept).toBe('image/png');
	pick(png(), log());
	expect(names(onFiles)).toEqual([['screenshot.png']]);
	expect(names(onReject)).toEqual([['build.log']]);
});

test('with multiple false the input takes one file and only the first goes to onFiles', async () => {
	const onFiles = vi.fn();
	await render(FileTriggerHarness, { onFiles, multiple: false });

	expect(input().multiple).toBe(false);
	pick(log(), png());
	expect(names(onFiles)).toEqual([['build.log']]);
});

test('disabled disables the button and the input and ignores picks', async () => {
	const onFiles = vi.fn();
	await render(FileTriggerHarness, { onFiles, disabled: true });

	await expect.element(trigger()).toBeDisabled();
	expect(input().disabled).toBe(true);
	pick(png());
	expect(onFiles).not.toHaveBeenCalled();
});

test('through child it renders onto a Button, which a loading state keeps from opening', async () => {
	const { rerender } = await render(FileTriggerHarness, { onFiles: () => {}, asButton: true });
	const opened = spyPicker();

	await expect.element(trigger()).toHaveAttribute('data-slot', 'button');
	await trigger().click();
	expect(opened).toHaveBeenCalledOnce();

	await rerender({ loading: true });
	await trigger().click();
	expect(opened).toHaveBeenCalledOnce();

	await rerender({ loading: false, disabled: true });
	await expect.element(trigger()).toBeDisabled();
});

test('the default button takes the color and background of its container', async () => {
	await render(FileTriggerHarness, { theme: 'carbon', onFiles: () => {} });
	const button = trigger().element();
	const style = getComputedStyle(button);

	expect(style.color).toBe(getComputedStyle(button.parentElement!).color);
	expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
	expect(style.borderStyle).toBe('none');
});

test('adds no whitespace after the trigger, so it can sit inside a sentence', async () => {
	await render(FileTriggerHarness, { onFiles: () => {} });

	const between: Node[] = [];
	for (let node = trigger().element().nextSibling; node !== input(); node = node!.nextSibling) {
		between.push(node!);
	}
	expect(between.map((node) => node.textContent).join('')).toBe('');
});

test('as its own button or on a Button it has no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const asButton of [false, true]) {
			const { container, unmount } = await render(FileTriggerHarness, {
				theme,
				asButton,
				onFiles: () => {}
			});
			const results = await axe.run(container);

			expect(results.violations).toEqual([]);
			expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
			await unmount();
		}
	}
});
