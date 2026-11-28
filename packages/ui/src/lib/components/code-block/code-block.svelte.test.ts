import { modifiers } from '@paltaio/tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import { forcedColors, line, outline } from '../style.test.utils.js';
import CodeBlockHarness from './CodeBlockHarness.test.svelte';

const longLine = `const url = 'https://example.com/${'segment/'.repeat(20)}';`;

function parts() {
	const root = page.getByTestId('column').element().querySelector('[data-slot="code-block"]');
	const pre = root?.querySelector<HTMLElement>('[data-slot="code-block-pre"]');
	const code = pre?.querySelector<HTMLElement>('[data-slot="code-block-code"]');
	if (!root || !pre || !code) throw new Error('code block not rendered');
	return { root, pre, code };
}

function stubClipboard() {
	const writeText = vi.fn((_text: string) => Promise.resolve());
	Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
	onTestFinished(() => {
		delete (navigator as { clipboard?: unknown }).clipboard;
	});
	return writeText;
}

test('renders the code in pre and code, with the language and a copy button in the header', async () => {
	await render(CodeBlockHarness, { code: 'bun install', language: 'sh', class: 'extra' });
	const { root, pre, code } = parts();

	expect(pre.tagName).toBe('PRE');
	expect(code.tagName).toBe('CODE');
	expect(code.parentElement).toBe(pre);
	expect(pre.textContent).toBe('bun install');
	expect([...root.classList]).toEqual(['palta-code-block', 'extra']);
	const header = root.querySelector('[data-slot="code-block-header"]');
	expect(header?.querySelector('[data-slot="code-block-language"]')?.textContent).toBe('sh');
	await expect.element(page.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
	expect(header?.contains(page.getByRole('button').element())).toBe(true);
});

test('the copy button sits above the code, not over it', async () => {
	await render(CodeBlockHarness, { code: longLine, language: 'ts' });
	const { pre } = parts();
	const button = page.getByRole('button', { name: 'Copy', exact: true }).element();

	expect(button.getBoundingClientRect().bottom).toBeLessThanOrEqual(
		pre.getBoundingClientRect().top
	);
});

test('without a language, the copy button sits beside the first line and adds no row', async () => {
	await render(CodeBlockHarness, { code: longLine });
	const { root, pre } = parts();
	const button = page.getByRole('button', { name: 'Copy', exact: true }).element();
	const box = button.getBoundingClientRect();
	const preBox = pre.getBoundingClientRect();
	const line = parseFloat(getComputedStyle(pre).lineHeight);
	const lineMiddle = preBox.top + parseFloat(getComputedStyle(pre).paddingTop) + line / 2;

	expect(preBox.top).toBe(root.getBoundingClientRect().top);
	expect(box.left).toBeGreaterThanOrEqual(preBox.right);
	expect(Math.abs(box.top + box.height / 2 - lineMiddle)).toBeLessThanOrEqual(0.5);
	expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth);
});

test('copies the code prop, also when children render highlighted markup', async () => {
	const writeText = stubClipboard();
	await render(CodeBlockHarness, { code: 'const limit = 5;', highlighted: true });
	const { pre, code } = parts();

	expect(code.querySelectorAll('span')).toHaveLength(2);
	expect(pre.textContent).toBe('const limit = 5;');
	await page.getByRole('button', { name: 'Copy', exact: true }).click();

	expect(writeText).toHaveBeenCalledExactlyOnceWith('const limit = 5;');
});

test('long lines scroll sideways, or wrap with wrap', async () => {
	const { rerender } = await render(CodeBlockHarness, { code: longLine });
	const { root, pre, code } = parts();
	const line = parseFloat(getComputedStyle(pre).lineHeight);

	expect(root.hasAttribute('data-wrap')).toBe(false);
	expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth);
	expect(code.getBoundingClientRect().height).toBe(line);

	await rerender({ wrap: true });
	expect(root.hasAttribute('data-wrap')).toBe(true);
	expect(pre.scrollWidth).toBe(pre.clientWidth);
	expect(code.getBoundingClientRect().height).toBeGreaterThan(line);
});

test('the pre is a named tab stop only while the code overflows', async () => {
	const { rerender } = await render(CodeBlockHarness, { code: longLine, language: 'TypeScript' });
	const region = page.getByRole('region', { name: 'TypeScript code' });

	await expect.element(region).toHaveAttribute('tabindex', '0');
	expect(region.element()).toBe(parts().pre);

	await rerender({ code: 'short' });
	await expect.poll(() => parts().pre.hasAttribute('tabindex')).toBe(false);
	expect(parts().pre.hasAttribute('role')).toBe(false);
	expect(parts().pre.hasAttribute('aria-label')).toBe(false);

	await rerender({ code: longLine, language: undefined });
	await expect
		.element(page.getByRole('region', { name: 'Code', exact: true }))
		.toHaveAttribute('tabindex', '0');

	await rerender({ width: 2000 });
	await expect.poll(() => parts().pre.hasAttribute('tabindex')).toBe(false);
});

test('the scrolling pre is named with the language exactly as given', async () => {
	await render(CodeBlockHarness, { code: longLine, language: 'C$&' });

	await expect.element(page.getByRole('region')).toHaveAccessibleName('C$& code');
});

test('code that streams past the edge is a named tab stop only while it overflows', async () => {
	const { rerender } = await render(CodeBlockHarness, { code: 'curl', language: 'sh' });
	const state = () => {
		const { pre } = parts();
		const overflows = pre.scrollWidth > pre.clientWidth;
		return `${overflows ? 'overflows' : 'fits'}: ${pre.getAttribute('role')} ${pre.getAttribute('tabindex')}`;
	};
	const seen: string[] = [];
	const show = async (code: string) => {
		await rerender({ code });
		await frame();
		await frame();
		seen.push(state());
	};

	// The line grows a chunk at a time, then the next chunk starts a new line and the first
	// line is rendered again without its flags.
	let code = 'curl';
	for (let chunk = 0; chunk < 12; chunk++) await show((code += ' --flag'));
	await show('curl\n--flag');

	expect(seen[0]).toBe('fits: null null');
	expect(seen[11]).toBe('overflows: region 0');
	expect(seen.at(-1)).toBe('fits: null null');
	for (const each of seen) expect(each).toMatch(/^(fits: null null|overflows: region 0)$/);
});

test('copy={false} drops the button, and without a language the header too', async () => {
	const { rerender } = await render(CodeBlockHarness, {
		code: 'ls',
		language: 'sh',
		copy: false
	});

	expect(page.getByRole('button').query()).toBeNull();
	expect(parts().root.querySelector('[data-slot="code-block-header"]')).not.toBeNull();

	await rerender({ language: undefined });
	expect(parts().root.querySelector('[data-slot="code-block-header"]')).toBeNull();
});

test('has no axe violations in every theme, scrolling or not', async () => {
	for (const theme of modifiers.theme.contexts) {
		for (const props of [
			{ code: 'bun install', language: 'sh' },
			{ code: longLine, language: 'ts' },
			{ code: 'const limit = 5;', highlighted: true },
			{ code: longLine, wrap: true, copy: false }
		]) {
			const { container, unmount } = await render(CodeBlockHarness, { theme, ...props });
			const scrolls = props.code === longLine && !props.wrap;
			if (scrolls) await expect.poll(() => parts().pre.tabIndex).toBe(0);
			const results = await axe.run(container);
			expect(results.violations).toEqual([]);
			// Axe cannot read the contrast of a line that runs past the visible part of the pre.
			if (!scrolls) {
				expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
			}
			await unmount();
		}
	}
});

test('in forced colors a code block has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(CodeBlockHarness, { code: 'bun install', language: 'sh' });

	expect(outline(parts().root)).toEqual(line(system('CanvasText')));
});
