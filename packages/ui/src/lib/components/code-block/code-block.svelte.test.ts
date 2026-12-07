import { modifiers } from '@paltaio/ui-tokens/appearance';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import { forcedColors, line, near, outline, rect } from '../style.test.utils.js';
import CodeBlockHarness from './CodeBlockHarness.test.svelte';

const longLine = `const url = 'https://example.com/${'segment/'.repeat(20)}';`;

/** `count` lines of 20 characters. */
const numbered = (count: number) =>
	Array.from({ length: count }, (_, i) => `line ${i + 1}`.padEnd(20, '-')).join('\n');

/** 10 lines that show 4 at a time: 12px of padding, 4 lines of 18px and the 24px fade. */
const collapsed = { code: numbered(10), collapse: 4, language: 'ts', width: 600 };

const toggle = () => page.getByRole('button', { name: /^Show (all \S+ lines|fewer lines)$/ });

function body() {
	const node = parts().root.querySelector<HTMLElement>('[data-slot="code-block-body"]');
	if (!node) throw new Error('no code block body');
	return node;
}

/** Turns motion off on the whole page until the test ends. */
function reduceMotion() {
	document.documentElement.toggleAttribute('data-rm', true);
	onTestFinished(() => document.documentElement.removeAttribute('data-rm'));
}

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

test('without a collapse of 1 or more there is no body, toggle or pre id', async () => {
	for (const collapse of [undefined, 0, -3, NaN, Infinity]) {
		const { unmount } = await render(CodeBlockHarness, { ...collapsed, collapse });
		const { root, pre } = parts();
		const what = String(collapse);

		expect(root.querySelector('[data-slot="code-block-body"]'), what).toBeNull();
		expect(toggle().query(), what).toBeNull();
		expect(root.hasAttribute('data-collapsible'), what).toBe(false);
		expect(pre.hasAttribute('id'), what).toBe(false);
		expect(pre.parentElement, what).toBe(root);
		await unmount();
	}
});

test('lines are counted from the code: a break at the end starts no line, and CRLF is one break', async () => {
	const { rerender } = await render(CodeBlockHarness, {
		...collapsed,
		code: 'a\nb\nc\n',
		collapse: 3
	});

	expect(toggle().query()).toBeNull();
	expect(parts().root.hasAttribute('data-collapsible')).toBe(false);

	await rerender({ code: 'a\r\nb\r\nc\r\nd' });
	await expect.element(toggle()).toHaveAccessibleName('Show all 4 lines');
});

test('collapsed, the code shows the given lines and the fade, and the next element follows them', async () => {
	await render(CodeBlockHarness, collapsed);

	expect(rect(body()).height).toBe(108);
	expect(rect(parts().pre).height).toBe(204);
	near(rect(page.getByTestId('after').element()).top - rect(body()).top, 108, 'next element');
});

test('expanded, the code takes its full height and the next element starts below it', async () => {
	reduceMotion();
	await render(CodeBlockHarness, collapsed);

	await toggle().click();
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
	near(rect(body()).height, rect(parts().pre).height, 'body');
	near(rect(page.getByTestId('after').element()).top, rect(parts().pre).bottom, 'next element');
});

test('the toggle shows all lines and then fewer, and reports the state of the code it controls', async () => {
	await render(CodeBlockHarness, collapsed);
	const { pre } = parts();

	await expect.element(toggle()).toHaveAccessibleName('Show all 10 lines');
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');
	expect(pre.id).not.toBe('');
	await expect.element(toggle()).toHaveAttribute('aria-controls', pre.id);

	await toggle().click();
	await expect.element(toggle()).toHaveAccessibleName('Show fewer lines');
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');

	await toggle().click();
	await expect.element(toggle()).toHaveAccessibleName('Show all 10 lines');
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');
});

test('the toggle keeps its width when its label changes', async () => {
	await render(CodeBlockHarness, collapsed);
	await document.fonts.ready;
	const width = rect(toggle().element()).width;

	await toggle().click();
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
	near(rect(toggle().element()).width, width, 'width', 0.5);
});

test('the line count in the toggle is formatted for the locale', async () => {
	const { rerender } = await render(CodeBlockHarness, {
		...collapsed,
		code: numbered(1204),
		locale: 'en'
	});

	await expect.element(toggle()).toHaveAccessibleName('Show all 1,204 lines');
	await rerender({ locale: 'de' });
	await expect.element(toggle()).toHaveAccessibleName('Show all 1.204 lines');
});

test('while collapsed, the copy button copies every line', async () => {
	const writeText = stubClipboard();
	await render(CodeBlockHarness, collapsed);

	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'false');
	await page.getByRole('button', { name: 'Copy', exact: true }).click();
	expect(writeText).toHaveBeenCalledExactlyOnceWith(numbered(10));
});

test('collapsed code is no tab stop though a line overflows, and expanded it is a named one', async () => {
	await render(CodeBlockHarness, { ...collapsed, code: `${'x'.repeat(300)}\n${numbered(9)}` });
	const { pre } = parts();
	await frame();
	await frame();

	expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth);
	expect(pre.hasAttribute('tabindex')).toBe(false);
	expect(pre.hasAttribute('role')).toBe(false);
	expect(pre.hasAttribute('aria-label')).toBe(false);

	await toggle().click();
	await expect.poll(() => pre.getAttribute('tabindex')).toBe('0');
	expect(pre.getAttribute('role')).toBe('region');
});

test('without a language, collapsible code has a header row above it, and short code keeps the copy button beside it', async () => {
	const { rerender } = await render(CodeBlockHarness, { ...collapsed, language: undefined });
	const header = parts().root.querySelector('[data-slot="code-block-header"]') as HTMLElement;
	const copy = page.getByRole('button', { name: 'Copy', exact: true }).element();

	expect(rect(header).bottom).toBeLessThanOrEqual(rect(body()).top + 0.5);
	expect(header.contains(toggle().element())).toBe(true);
	expect(header.contains(copy)).toBe(true);

	await rerender({ code: numbered(3) });
	await expect.poll(() => toggle().query()).toBeNull();
	const { pre } = parts();
	const box = rect(page.getByRole('button', { name: 'Copy', exact: true }).element());
	const lineMiddle =
		rect(pre).top +
		parseFloat(getComputedStyle(pre).paddingTop) +
		parseFloat(getComputedStyle(pre).lineHeight) / 2;
	expect(box.left).toBeGreaterThanOrEqual(rect(pre).right);
	near(box.top + box.height / 2, lineMiddle, 'copy button middle', 0.5);
});

test('highlighted children collapse by the lines of the code', async () => {
	await render(CodeBlockHarness, { ...collapsed, markup: true });

	expect(parts().code.querySelectorAll('span')).toHaveLength(10);
	await expect.element(toggle()).toHaveAccessibleName('Show all 10 lines');
});

test('the fade sits over the end of collapsed code and moves out of the box when expanded', async () => {
	reduceMotion();
	await render(CodeBlockHarness, collapsed);

	expect(getComputedStyle(body()).getPropertyValue('mask-position')).toBe('0px -24px');
	await toggle().click();
	await expect.element(toggle()).toHaveAttribute('aria-expanded', 'true');
	expect(getComputedStyle(body()).getPropertyValue('mask-position')).toBe('0px 0px');
});

test('in forced colors collapsed code ends at a line, with no fade', async (context) => {
	await forcedColors(context);
	await render(CodeBlockHarness, collapsed);

	expect(getComputedStyle(body()).getPropertyValue('mask-image')).toBe('none');
	expect(rect(body()).height).toBe(84);
});

test('code that streams past the limit collapses in the same pre', async () => {
	const { rerender } = await render(CodeBlockHarness, { ...collapsed, code: numbered(3) });
	const { pre } = parts();
	expect(toggle().query()).toBeNull();

	await rerender({ code: numbered(10) });
	await expect.element(toggle()).toHaveAccessibleName('Show all 10 lines');
	expect(parts().pre).toBe(pre);
});

test('has no axe violations in every theme, collapsed and expanded, with and without a language', async () => {
	for (const theme of modifiers.theme.contexts) {
		for (const language of ['ts', undefined]) {
			const { container, unmount } = await render(CodeBlockHarness, {
				...collapsed,
				theme,
				language
			});
			for (const expanded of ['false', 'true']) {
				if (expanded === 'true') await toggle().click();
				await expect.element(toggle()).toHaveAttribute('aria-expanded', expanded);
				const { violations } = await axe.run(container);
				expect(violations, `${theme}, ${language}, expanded ${expanded}`).toEqual([]);
			}
			await unmount();
		}
	}
});
