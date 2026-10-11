import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	iconArchive,
	iconBinary,
	iconEntry,
	iconMarkdown,
	iconScript,
	type IconData
} from '../../icons/index.js';
import Attachment from './Attachment.svelte';
import AttachmentCases from './AttachmentCases.test.svelte';
import { fileIcon, formatSize } from './format.js';

const chip = () => document.querySelector<HTMLElement>('[data-slot="attachment"]')!;
const slot = (name: string) => chip().querySelector(`[data-slot="${name}"]`);

/** A 1x1 PNG. */
const pixel =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

/** The markup of an icon as the browser serializes it, to compare with a rendered icon. */
function markup(icon: IconData) {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.innerHTML = icon.body;
	return svg.innerHTML;
}

afterEach(() => {
	vi.restoreAllMocks();
});

test('formats sizes with the units of Intl.NumberFormat', async () => {
	expect(formatSize(512, 'en')).toBe('512 bytes');
	expect(formatSize(2048, 'en')).toBe('2 kB');
	expect(formatSize(999_949, 'en')).toBe('999.9 kB');
	expect(formatSize(999_950, 'en')).toBe('1 MB');
	expect(formatSize(1_234_567, 'en')).toBe('1.2 MB');
	expect(formatSize(3_500_000_000, 'en')).toBe('3.5 GB');

	await render(Attachment, { name: 'report.pdf', size: 1_234_567 });
	expect(slot('attachment-size')?.textContent?.trim()).toBe('1.2 MB');
	expect(chip().dataset.status).toBe('ready');
});

test('picks the icon from the MIME type, then the extension', async () => {
	expect(fileIcon('text/markdown', 'notes')).toBe(iconMarkdown);
	expect(fileIcon(undefined, 'Backup.ZIP')).toBe(iconArchive);
	expect(fileIcon('application/json; charset=utf-8', 'data')).toBe(iconScript);
	expect(fileIcon('text/x-diff', 'change.diff')).toBe(iconEntry);
	expect(fileIcon('application/pdf', 'report.pdf')).toBe(iconBinary);
	expect(fileIcon(undefined, '.env')).toBe(iconBinary);

	await render(Attachment, { name: 'build.zip' });
	expect(slot('attachment-media')?.querySelector('svg')?.innerHTML).toBe(markup(iconArchive));
});

test('shows an image URL as the thumbnail', async () => {
	await render(Attachment, { name: 'pixel.png', type: 'image/png', src: pixel });
	const image = slot('attachment-thumbnail') as HTMLImageElement;

	expect(image.getAttribute('src')).toBe(pixel);
	expect(image.alt).toBe('');
	expect(slot('attachment-media')?.querySelector('svg')).toBeNull();
});

test('shows a Blob through an object URL, revoked when the Blob changes and on unmount', async () => {
	const created = vi.spyOn(URL, 'createObjectURL');
	const revoked = vi.spyOn(URL, 'revokeObjectURL');
	const image = await (await fetch(pixel)).blob();
	const { rerender, unmount } = await render(Attachment, { name: 'pixel.png', src: image });

	const first = created.mock.results[0].value as string;
	expect(first).toMatch(/^blob:/);
	await expect.poll(() => slot('attachment-thumbnail')?.getAttribute('src')).toBe(first);

	await rerender({ src: image.slice() });
	const second = created.mock.results[1].value as string;
	expect(revoked.mock.calls).toEqual([[first]]);
	await expect.poll(() => slot('attachment-thumbnail')?.getAttribute('src')).toBe(second);

	await unmount();
	expect(revoked.mock.calls).toEqual([[first], [second]]);
});

test('shows the type icon for a Blob that is not an image, with no object URL', async () => {
	const created = vi.spyOn(URL, 'createObjectURL');
	const file = new File(['# Notes'], 'notes.md', { type: 'text/markdown' });
	await render(Attachment, { name: file.name, type: file.type, src: file });

	expect(created).not.toHaveBeenCalled();
	expect(slot('attachment-thumbnail')).toBeNull();
	expect(slot('attachment-media')?.querySelector('svg')?.innerHTML).toBe(markup(iconMarkdown));
});

test('falls back to the type icon when the image fails to load', async () => {
	await render(Attachment, { name: 'broken.png', type: 'image/png', src: 'data:image/png,nope' });

	await expect.poll(() => slot('attachment-thumbnail')).toBeNull();
	expect(slot('attachment-media')?.querySelector('svg')?.innerHTML).toBe(markup(iconBinary));
});

test('uploading shows a progressbar with its value, or none while indeterminate', async () => {
	const { rerender } = await render(Attachment, {
		name: 'archive.zip',
		size: 2048,
		status: 'uploading',
		progress: 0.424
	});
	const bar = page.getByRole('progressbar', { name: 'Uploading archive.zip' });

	await expect.element(bar).toHaveAttribute('aria-valuenow', '42');
	await expect.element(bar).toHaveAttribute('aria-valuemin', '0');
	await expect.element(bar).toHaveAttribute('aria-valuemax', '100');
	expect(chip().dataset.status).toBe('uploading');

	await rerender({ progress: undefined });
	await expect.element(bar).not.toHaveAttribute('aria-valuenow');
	await expect.element(bar).toHaveAttribute('data-indeterminate', '');

	await rerender({ status: 'ready' });
	expect(page.getByRole('progressbar').query()).toBeNull();
});

test('error shows the message as text, or the default message', async () => {
	const { rerender } = await render(Attachment, {
		name: 'archive.zip',
		size: 2048,
		status: 'error',
		error: 'Larger than 10 MB'
	});

	expect(slot('attachment-error')?.textContent?.trim()).toBe('Larger than 10 MB');
	expect(slot('attachment-size')).toBeNull();

	await rerender({ error: undefined });
	expect(slot('attachment-error')?.textContent?.trim()).toBe('Upload failed');
});

test('remove and retry are buttons named with the file, retry only in the error status', async () => {
	const onRemove = vi.fn();
	const onRetry = vi.fn();
	const { rerender } = await render(Attachment, { name: 'archive.zip', onRemove, onRetry });
	const remove = page.getByRole('button', { name: 'Remove archive.zip' });
	const retry = page.getByRole('button', { name: 'Retry upload of archive.zip' });

	expect(retry.query()).toBeNull();
	await remove.click();
	expect(onRemove).toHaveBeenCalledExactlyOnceWith();

	await rerender({ status: 'error' });
	await retry.click();
	expect(onRetry).toHaveBeenCalledExactlyOnceWith();
});

test('href makes the name a link, and the full name shows on hover', async () => {
	const name = 'quarterly-infrastructure-capacity-review-final-version.pdf';
	await render(Attachment, { name, href: '/files/42', style: 'inline-size: 200px' });
	const link = page.getByRole('link', { name });

	await expect.element(link).toHaveAttribute('href', '/files/42');
	await expect.element(link).toHaveAttribute('title', name);
	const node = link.element();
	expect(node.scrollWidth).toBeGreaterThan(node.clientWidth);
});

test('a chip stays within 20rem, and a long name ends in an ellipsis before the size', async () => {
	const name = 'infrastructure-capacity-review-for-the-second-half-of-the-year.pdf';
	await render(Attachment, { name, size: 1_240_000 });
	const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	const box = chip().getBoundingClientRect();
	const label = slot('attachment-name') as HTMLElement;

	expect(box.width).toBeLessThanOrEqual(20 * rem);
	expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
	expect(slot('attachment-size')!.getBoundingClientRect().right).toBeLessThanOrEqual(box.right);
});

test('the indeterminate bar sweeps, and rests under reduced motion', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	const { rerender } = await render(AttachmentCases);
	const bar = () =>
		document.querySelector('[data-indeterminate] > .palta-attachment-bar') as HTMLElement;
	const animation = () => getComputedStyle(bar()).animationName;

	expect(animation()).toBe('palta-attachment-sweep');
	await rerender({ reducedMotion: true });
	expect(animation()).toBe('none');

	await rerender({ reducedMotion: false });
	await commands.emulateReducedMotion(true);
	expect(animation()).toBe('none');
});

test('every case has no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(AttachmentCases, { theme });
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		await unmount();
	}
});
