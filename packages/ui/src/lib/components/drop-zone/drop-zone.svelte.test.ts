import axe from 'axe-core';
import { flushSync } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DropZoneHarness from './DropZoneHarness.test.svelte';

const zone = () => page.getByTestId('zone').element() as HTMLElement;
const nested = () => page.getByTestId('nested').element();
const message = () => page.getByRole('textbox', { name: 'Message' }).element();
const overlay = () => zone().querySelector('[data-slot="drop-zone-overlay"]');

/** The names of the files of each call of a callback. */
const names = (callback: { mock: { calls: File[][][] } }) =>
	callback.mock.calls.map(([files]) => files.map((file) => file.name));

const png = () => new File(['png'], 'screenshot.png', { type: 'image/png' });
const pdf = () => new File(['pdf'], 'invoice.pdf', { type: 'application/pdf' });
const log = () => new File(['log'], 'build.log', { type: 'text/plain' });

function transfer(...items: (File | string)[]) {
	const data = new DataTransfer();
	for (const item of items) {
		if (typeof item === 'string') data.setData('text/plain', item);
		else data.items.add(item);
	}
	return data;
}

/** The last drop effect a handler set on a transfer, which a constructed transfer does not keep. */
function dropEffect(data: DataTransfer) {
	let effect = 'unset';
	Object.defineProperty(data, 'dropEffect', {
		get: () => effect,
		set: (value: string) => (effect = value)
	});
	return () => effect;
}

/** Dispatches a drag event that bubbles, then applies the state changes it made. */
function drag(target: Element, type: string, data: DataTransfer) {
	const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data });
	target.dispatchEvent(event);
	flushSync();
	return event;
}

function paste(target: Element, data: DataTransfer) {
	const event = new ClipboardEvent('paste', {
		bubbles: true,
		cancelable: true,
		clipboardData: data
	});
	// Firefox leaves the files out of the clipboardData of a constructed ClipboardEvent.
	if (event.clipboardData !== data) Object.defineProperty(event, 'clipboardData', { value: data });
	target.dispatchEvent(event);
	flushSync();
	return event;
}

test('a file drop goes to onFiles, and the overlay shows the drop label until the drop', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles });
	const data = transfer(png());
	const effect = dropEffect(data);

	expect(zone().dataset.slot).toBe('drop-zone');
	drag(zone(), 'dragenter', data);
	expect(drag(zone(), 'dragover', data).defaultPrevented).toBe(true);
	expect(effect()).toBe('copy');
	expect(zone().dataset.dragging).toBe('');
	expect(overlay()?.textContent?.trim()).toBe('Drop files to attach');

	expect(drag(zone(), 'drop', data).defaultPrevented).toBe(true);
	expect(names(onFiles)).toEqual([['screenshot.png']]);
	expect(overlay()).toBeNull();
	expect(zone().dataset.dragging).toBeUndefined();
});

test('a text drag shows no overlay and is left to the browser', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles });
	const data = transfer('a quote');

	drag(message(), 'dragenter', data);
	expect(drag(message(), 'dragover', data).defaultPrevented).toBe(false);
	expect(overlay()).toBeNull();
	expect(drag(message(), 'drop', data).defaultPrevented).toBe(false);
	expect(onFiles).not.toHaveBeenCalled();
});

test('the overlay stays while the drag crosses children, and clears when it leaves', async () => {
	await render(DropZoneHarness, { onFiles: () => {} });
	const data = transfer(png());
	const observer = new MutationObserver(() => {});
	observer.observe(zone(), { attributeFilter: ['data-dragging'], attributeOldValue: true });
	onTestFinished(() => observer.disconnect());

	// A drag enters the next element before it leaves the last one.
	drag(zone(), 'dragenter', data);
	drag(message(), 'dragenter', data);
	drag(zone(), 'dragleave', data);
	drag(nested(), 'dragenter', data);
	drag(message(), 'dragleave', data);
	drag(zone(), 'dragenter', data);
	drag(nested(), 'dragleave', data);
	expect(overlay()).not.toBeNull();

	drag(zone(), 'dragleave', data);
	expect(overlay()).toBeNull();
	// One change on, one off: the old values of the attribute.
	expect(observer.takeRecords().map((record) => record.oldValue)).toEqual([null, '']);
});

test('the overlay clears on Escape and when a drag ends elsewhere', async () => {
	await render(DropZoneHarness, { onFiles: () => {} });
	const data = transfer(png());

	drag(nested(), 'dragenter', data);
	expect(overlay()).not.toBeNull();
	window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
	flushSync();
	expect(overlay()).toBeNull();

	drag(nested(), 'dragenter', data);
	expect(overlay()).not.toBeNull();
	window.dispatchEvent(new DragEvent('dragend'));
	flushSync();
	expect(overlay()).toBeNull();
});

test('accept sends rejected files to onReject, never to onFiles', async () => {
	const onFiles = vi.fn();
	const onReject = vi.fn();
	await render(DropZoneHarness, { onFiles, onReject, accept: 'image/*, .PDF' });

	drag(zone(), 'drop', transfer(png(), log(), pdf()));
	expect(names(onFiles)).toEqual([['screenshot.png', 'invoice.pdf']]);
	expect(names(onReject)).toEqual([['build.log']]);

	onFiles.mockClear();
	onReject.mockClear();
	drag(zone(), 'drop', transfer(log()));
	expect(onFiles).not.toHaveBeenCalled();
	expect(names(onReject)).toEqual([['build.log']]);
});

test('with multiple false only the first accepted file goes to onFiles', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles, multiple: false, accept: '.pdf' });

	const receipt = new File(['pdf'], 'receipt.pdf', { type: 'application/pdf' });
	drag(zone(), 'drop', transfer(png(), pdf(), receipt));
	expect(names(onFiles)).toEqual([['invoice.pdf']]);
});

test('a paste with files is prevented and forwarded; a text paste is left alone', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles });

	expect(paste(message(), transfer(png())).defaultPrevented).toBe(true);
	expect(names(onFiles)).toEqual([['screenshot.png']]);

	onFiles.mockClear();
	expect(paste(message(), transfer('some text')).defaultPrevented).toBe(false);
	expect(onFiles).not.toHaveBeenCalled();
});

test('a pasted image without a name gets one from the messages and its type', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles });

	paste(message(), transfer(new File(['png'], '', { type: 'image/png' })));
	const [[[file]]] = onFiles.mock.calls;
	expect(file).toBeInstanceOf(File);
	expect(file.name).toBe('Pasted image.png');
	expect(file.type).toBe('image/png');
});

test('with paste false a file paste is left to the browser', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles, paste: false });

	expect(paste(message(), transfer(png())).defaultPrevented).toBe(false);
	expect(onFiles).not.toHaveBeenCalled();
});

test('disabled ignores drops and pastes and shows no overlay', async () => {
	const onFiles = vi.fn();
	await render(DropZoneHarness, { onFiles, disabled: true });
	const data = transfer(png());
	const effect = dropEffect(data);

	drag(zone(), 'dragenter', data);
	expect(drag(zone(), 'dragover', data).defaultPrevented).toBe(true);
	expect(effect()).toBe('none');
	expect(overlay()).toBeNull();
	expect(zone().dataset.disabled).toBe('');
	drag(zone(), 'drop', data);
	expect(paste(message(), transfer(png())).defaultPrevented).toBe(false);
	expect(onFiles).not.toHaveBeenCalled();
});

test('the overlay fades in, without the fade under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	const { rerender } = await render(DropZoneHarness, { onFiles: () => {} });
	const data = transfer(png());
	const animation = () => getComputedStyle(overlay() as Element).animationName;

	drag(zone(), 'dragenter', data);
	expect(animation()).toBe('palta-drop-zone-in');

	await rerender({ reducedMotion: true });
	expect(animation()).toBe('none');

	await rerender({ reducedMotion: false });
	await commands.emulateReducedMotion(true);
	expect(animation()).toBe('none');
});

test('the zone with its overlay has no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(DropZoneHarness, { theme, onFiles: () => {} });
		drag(zone(), 'dragenter', transfer(png()));
		expect(overlay()).not.toBeNull();
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		await unmount();
	}
});
