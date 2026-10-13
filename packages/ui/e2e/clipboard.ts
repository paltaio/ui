import { expect, type BrowserContext, type Page } from '@playwright/test';

interface Write {
	text: string;
	ok: boolean | null;
}

type ClipboardWindow = Window & { writes?: Write[] };

/** Lets the page write to the clipboard. Firefox and WebKit allow a write on a click without it. */
export async function allowClipboard(context: BrowserContext, browserName: string) {
	if (browserName === 'chromium')
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
}

/**
 * Records each `navigator.clipboard.writeText` call and its outcome. `missing` takes the API
 * away, as on a page served over plain HTTP; `reject` makes the browser refuse the write.
 */
export async function spyOnClipboard(
	page: Page,
	mode: 'browser' | 'missing' | 'reject' = 'browser'
) {
	await page.addInitScript((mode) => {
		const writes: Write[] = [];
		(window as ClipboardWindow).writes = writes;
		if (mode === 'missing') {
			Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
			return;
		}
		const clipboard = navigator.clipboard as Clipboard | undefined;
		if (!clipboard) return;
		const write = clipboard.writeText.bind(clipboard);
		clipboard.writeText = (text: string) => {
			const entry: Write = { text, ok: null };
			writes.push(entry);
			const result =
				mode === 'reject'
					? Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'))
					: write(text);
			return result.then(
				() => {
					entry.ok = true;
				},
				(error: unknown) => {
					entry.ok = false;
					throw error;
				}
			);
		};
	}, mode);
}

export const lastWrite = (page: Page) =>
	page.evaluate(() => (window as ClipboardWindow).writes?.at(-1) ?? null);

export const writeCount = (page: Page) =>
	page.evaluate(() => (window as ClipboardWindow).writes?.length);

/** Waits for the last write to end, and returns it. */
export const settledWrite = async (page: Page) => {
	await expect.poll(async () => (await lastWrite(page))?.ok ?? null).not.toBeNull();
	const write = await lastWrite(page);
	if (!write) throw new Error('nothing was written');
	return write;
};
