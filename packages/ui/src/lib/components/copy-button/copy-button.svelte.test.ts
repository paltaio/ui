import axe from 'axe-core';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import CopyButtonHarness from './CopyButtonHarness.test.svelte';

const button = () => page.getByRole('button', { name: 'Copy', exact: true });
const status = () => page.getByRole('status');

/** Replaces `navigator.clipboard` for one test; without `writeText` the API is missing. */
function stubClipboard(writeText?: (text: string) => Promise<void>) {
	Object.defineProperty(navigator, 'clipboard', {
		configurable: true,
		value: writeText ? { writeText } : undefined
	});
	onTestFinished(() => {
		delete (navigator as { clipboard?: unknown }).clipboard;
	});
}

const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

afterEach(() => {
	vi.useRealTimers();
});

test('renders an icon-only ghost button with a stable name and an empty live region', async () => {
	await render(CopyButtonHarness);

	await expect.element(button()).toHaveAttribute('data-slot', 'copy-button');
	await expect.element(button()).toHaveAttribute('data-variant', 'ghost');
	await expect.element(button()).toHaveAttribute('data-size', 'sm');
	await expect.element(button()).toHaveAttribute('data-icon-only', '');
	await expect.element(button()).not.toHaveAttribute('data-state');
	await expect.element(status()).toHaveTextContent('');
	expect(status().element().getAttribute('data-slot')).toBe('copy-button-status');
});

test('takes label, size, variant, and class', async () => {
	await render(CopyButtonHarness, {
		label: 'Copy key',
		size: 'md',
		variant: 'soft',
		class: 'extra'
	});
	const copy = page.getByRole('button', { name: 'Copy key', exact: true });

	await expect.element(copy).toHaveAttribute('data-size', 'md');
	await expect.element(copy).toHaveAttribute('data-variant', 'soft');
	await expect.element(copy).toHaveClass('palta-copy-button');
	await expect.element(copy).toHaveClass('extra');
});

test('copies a string value, then shows and announces success', async () => {
	const writeText = vi.fn(() => Promise.resolve());
	const onCopy = vi.fn();
	stubClipboard(writeText);
	await render(CopyButtonHarness, { onCopy });
	const icon = () => button().element().querySelector('svg')?.innerHTML;
	const idle = icon();

	await button().click();

	expect(writeText).toHaveBeenCalledWith('key_4f9a2c');
	await expect.element(button()).toHaveAttribute('data-state', 'copied');
	await expect.element(status()).toHaveTextContent('Copied');
	await expect.element(button()).toHaveAccessibleName('Copy');
	expect(icon()).not.toBe(idle);
	expect(onCopy).toHaveBeenCalledExactlyOnceWith('key_4f9a2c');
});

test('calls a function value at click time and copies its result', async () => {
	const writeText = vi.fn(() => Promise.resolve());
	stubClipboard(writeText);
	let count = 0;
	const value = vi.fn(() => `token-${++count}`);
	await render(CopyButtonHarness, { value });

	expect(value).not.toHaveBeenCalled();
	await button().click();
	await expect.element(status()).toHaveTextContent('Copied');
	await button().click();

	await expect.poll(() => writeText.mock.calls).toEqual([['token-1'], ['token-2']]);
});

test('a second copy within the result window is announced again', async () => {
	stubClipboard(() => Promise.resolve());
	await render(CopyButtonHarness);
	await button().click();
	await expect.element(status()).toHaveTextContent('Copied');
	const region = status().element();
	const texts: string[] = [];
	const observer = new MutationObserver(() => texts.push(region.textContent ?? ''));
	observer.observe(region, { childList: true, characterData: true, subtree: true });
	onTestFinished(() => observer.disconnect());

	await button().click();

	await expect.poll(() => texts).toEqual(['', 'Copied']);
});

test('a rejected write shows and announces the failure and calls onError', async () => {
	const error = new DOMException('Write permission denied.', 'NotAllowedError');
	stubClipboard(() => Promise.reject(error));
	const onCopy = vi.fn();
	const onError = vi.fn();
	await render(CopyButtonHarness, { onCopy, onError });
	const icon = () => button().element().querySelector('svg')?.innerHTML;
	const idle = icon();

	await button().click();

	await expect.element(button()).toHaveAttribute('data-state', 'failed');
	await expect.element(status()).toHaveTextContent('Copy failed');
	await expect.element(button()).toHaveAccessibleName('Copy');
	expect(icon()).not.toBe(idle);
	expect(onError).toHaveBeenCalledExactlyOnceWith(error);
	expect(onCopy).not.toHaveBeenCalled();
});

test('a missing clipboard API fails without throwing', async () => {
	stubClipboard();
	const onError = vi.fn();
	await render(CopyButtonHarness, { onError });

	await button().click();

	await expect.element(status()).toHaveTextContent('Copy failed');
	expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(Error));
});

test('a value function that throws fails the copy', async () => {
	const writeText = vi.fn(() => Promise.resolve());
	stubClipboard(writeText);
	const error = new Error('no value');
	const onError = vi.fn();
	await render(CopyButtonHarness, {
		value: () => {
			throw error;
		},
		onError
	});

	await button().click();

	await expect.element(button()).toHaveAttribute('data-state', 'failed');
	expect(onError).toHaveBeenCalledExactlyOnceWith(error);
	expect(writeText).not.toHaveBeenCalled();
});

test('the result lasts 1.5 seconds, and another click restarts the timer', async () => {
	stubClipboard(() => Promise.resolve());
	await render(CopyButtonHarness);
	fakeTimers();

	await button().click();
	await expect.element(button()).toHaveAttribute('data-state', 'copied');
	vi.advanceTimersByTime(1000);
	await button().click();
	await expect.poll(() => vi.getTimerCount()).toBe(1);
	vi.advanceTimersByTime(1000);
	await expect.element(button()).toHaveAttribute('data-state', 'copied');
	vi.advanceTimersByTime(500);
	await expect.element(button()).not.toHaveAttribute('data-state');
	await expect.element(status()).toHaveTextContent('');
});

test('unmounting clears the timer', async () => {
	stubClipboard(() => Promise.resolve());
	const { unmount } = await render(CopyButtonHarness);
	const set = vi.spyOn(globalThis, 'setTimeout');
	const clear = vi.spyOn(globalThis, 'clearTimeout');

	await button().click();
	await expect.element(button()).toHaveAttribute('data-state', 'copied');
	const index = set.mock.calls.findLastIndex(([, delay]) => delay === 1500);
	const timer = set.mock.results[index]?.value;
	expect(timer).toBeDefined();
	expect(clear).not.toHaveBeenCalledWith(timer);
	await unmount();

	expect(clear).toHaveBeenCalledWith(timer);
});

test('takes its name and announcements from Config', async () => {
	stubClipboard(() => Promise.reject(new Error('denied')));
	await render(CopyButtonHarness, {
		messages: { copy: 'Copiar', copied: 'Copiado', copyFailed: 'No se pudo copiar' }
	});
	const copy = page.getByRole('button', { name: 'Copiar', exact: true });

	await copy.click();

	await expect.element(status()).toHaveTextContent('No se pudo copiar');
	await expect.element(copy).toHaveAccessibleName('Copiar');
});

test('every state has no axe violations in carbon and graphite', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const result of ['idle', 'copied', 'failed']) {
			stubClipboard(() => (result === 'copied' ? Promise.resolve() : Promise.reject()));
			const { container, unmount } = await render(CopyButtonHarness, { theme });
			if (result !== 'idle') {
				await button().click();
				await expect.element(button()).toHaveAttribute('data-state', result);
			}
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
