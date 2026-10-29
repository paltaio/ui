import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DialogHarness from './DialogHarness.test.svelte';
import { close, content, dialog, own, state, trigger } from './dialog.test.utils.js';

const field = () => page.getByRole('textbox', { name: 'Name' });

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
async function press(testId: string, x: number, y: number) {
	const selector = page.getByTestId(testId).selector;
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: { selector, x, y }, button: 'down' });
	await commands.mouse({ button: 'up' });
}

test('the trigger opens a modal dialog named by its title and described by its description', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { onOpenChange });

	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('data-slot', 'dialog-trigger');
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');
	expect(content().query()).toBeNull();

	await trigger().click();
	const modal = page.getByRole('dialog');
	await expect.element(modal).toBeVisible();
	await expect.element(modal).toHaveAccessibleName('Rename the snapshot');
	await expect
		.element(modal)
		.toHaveAccessibleDescription('The new name shows in the list right away.');
	expect(dialog().tagName).toBe('DIALOG');
	expect(dialog().matches(':modal')).toBe(true);
	await expect.element(content()).toHaveAttribute('data-slot', 'dialog-content');
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(content()).not.toHaveAttribute('data-side');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('aria-controls', dialog().id);
	await expect.element(trigger()).toHaveAttribute('data-state', 'open');
	await expect
		.element(modal.getByRole('heading', { level: 2 }))
		.toHaveAttribute('data-slot', 'dialog-title');
	await expect
		.element(modal.getByRole('paragraph'))
		.toHaveAttribute('data-slot', 'dialog-description');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('open is bindable both ways, and a change from outside reports nothing', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(DialogHarness, { onOpenChange });

	await rerender({ open: true });
	await expect.element(content()).toBeVisible();
	expect(dialog().matches(':modal')).toBe(true);
	await expect.element(state()).toHaveTextContent('Open');

	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).not.toHaveBeenCalled();

	await trigger().click();
	await close().click();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('with nothing focusable inside, the dialog itself has focus, and Tab keeps it there', async () => {
	await render(DialogHarness, { controls: false });

	await trigger().click();
	await expect.element(content()).toHaveFocus();
	await userEvent.tab();
	await expect.element(content()).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(content()).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(trigger()).toHaveFocus();
});

test('focus moves to the first field inside, Tab and Shift+Tab go around past either end, and Escape returns it to the trigger', async () => {
	await render(DialogHarness);

	await trigger().click();
	await expect.element(field()).toHaveFocus();
	await userEvent.tab();
	await expect.element(close()).toHaveFocus();
	await userEvent.tab();
	await expect.element(field()).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(close()).toHaveFocus();
	await userEvent.tab({ shift: true });
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('Escape closes only the topmost of nested dialogs', async () => {
	await render(DialogHarness, { nested: true });
	await trigger().click();
	const details = page.getByRole('button', { name: 'Details' });
	await details.click();
	const inner = page.getByTestId('inner');
	await expect.element(inner).toBeVisible();
	expect((inner.element() as HTMLDialogElement).matches(':modal')).toBe(true);

	await userEvent.keyboard('{Escape}');
	await expect.element(inner).not.toBeInTheDocument();
	await expect.element(content()).toBeVisible();
	expect(dialog().matches(':modal')).toBe(true);
	await expect.element(details).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('a nested dialog has a lighter backdrop, and the outer one keeps its own', async () => {
	await render(DialogHarness, { nested: true });
	await trigger().click();
	await expect.element(content()).toBeVisible();
	const color = (element: Element) => getComputedStyle(element, '::backdrop').backgroundColor;
	// The alpha of a color, drawn onto a transparent pixel.
	const alpha = (value: string) => {
		const context = new OffscreenCanvas(1, 1).getContext('2d')!;
		context.fillStyle = value;
		context.fillRect(0, 0, 1, 1);
		return context.getImageData(0, 0, 1, 1).data[3] / 255;
	};
	const outer = color(dialog());
	expect(alpha(outer)).toBeGreaterThan(0.5);

	await page.getByRole('button', { name: 'Details' }).click();
	const inner = page.getByTestId('inner');
	await expect.element(inner).toBeVisible();
	expect(alpha(color(inner.element()))).toBeCloseTo(alpha(outer) * 0.4, 1);
	expect(color(dialog())).toBe(outer);
	expect(getComputedStyle(inner.element()).boxShadow).not.toBe('none');
});

test('a press on the backdrop closes the dialog, a press inside it does not', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	await press('content', 0.5, 0.5);
	await expect.element(content()).toBeVisible();

	// Starts in the dialog and ends on the backdrop, as a text selection does.
	await commands.mouse({ to: { selector: content().selector, x: 0.5, y: 0.5 }, button: 'down' });
	await commands.mouse({ to: { selector: content().selector, x: 0.5, y: -0.25 }, button: 'up' });
	await expect.element(content()).toBeVisible();
	expect(onOpenChange.mock.calls).toEqual([[true]]);

	await press('content', 0.5, -0.25);
	await expect.element(content()).not.toBeInTheDocument();
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	await expect.element(trigger()).toHaveFocus();
});

test('with interactOutsideBehavior="ignore" a press on the backdrop keeps the dialog open', async () => {
	await render(DialogHarness, { interactOutsideBehavior: 'ignore' });
	await trigger().click();

	await press('content', 0.5, -0.25);
	await expect.element(content()).toBeVisible();
	await expect.element(state()).toHaveTextContent('Open');
});

test('Dialog.Close closes the dialog', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { onOpenChange });
	await trigger().click();

	await expect.element(close()).toHaveAttribute('type', 'button');
	await expect.element(close()).toHaveAttribute('data-slot', 'dialog-close');
	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	await expect.element(trigger()).toHaveFocus();
});

test('after Dialog.Close, onCloseAutoFocus runs once, out of the top layer', async () => {
	let modal: boolean | undefined;
	const onCloseAutoFocus = vi.fn(() => {
		modal = node.matches(':modal');
	});
	await render(DialogHarness, { onCloseAutoFocus });
	await trigger().click();
	const node = dialog();

	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onCloseAutoFocus).toHaveBeenCalledOnce();
	expect(modal).toBe(false);
});

/** Opens the dialog from a button outside it, then removes that button. */
async function openFromGoneButton(rerender: (props: { open: boolean }) => Promise<void>) {
	const opener = document.createElement('button');
	document.body.append(opener);
	opener.focus();
	await rerender({ open: true });
	await expect.element(content()).toBeVisible();
	opener.remove();
}

test('after an onCloseAutoFocus handler prevents the default, focus stays on the body', async () => {
	const { rerender } = await render(DialogHarness, {
		onCloseAutoFocus: (event: Event) => event.preventDefault()
	});
	await openFromGoneButton(rerender);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(document.body);
});

test('when the element focused before opening is gone, focus goes to the trigger', async () => {
	const { rerender } = await render(DialogHarness);
	await openFromGoneButton(rerender);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('a <form method="dialog"> submit calls onCloseAutoFocus once', async () => {
	const onCloseAutoFocus = vi.fn();
	await render(DialogHarness, { form: true, onCloseAutoFocus });
	await trigger().click();

	await page.getByRole('button', { name: 'Save' }).click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(onCloseAutoFocus).toHaveBeenCalledOnce();
});

test('Buttons from the child snippets are the trigger and the close button', async () => {
	await render(DialogHarness, { button: true });

	await expect.element(trigger()).toHaveAttribute('data-slot', 'button');
	await expect.element(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	await trigger().click();
	await expect.element(content()).toBeVisible();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');

	await expect.element(close()).toHaveAttribute('data-slot', 'button');
	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).toBeVisible();
});

test('a loading or disabled Button as the trigger does not open the dialog', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(DialogHarness, { button: true, onOpenChange });

	for (const inactive of ['loading', 'disabled'] as const) {
		await rerender({ inactive });
		(trigger().element() as HTMLElement).click();
		expect(onOpenChange).not.toHaveBeenCalled();
		await expect.element(state()).toHaveTextContent('Closed');
	}

	await rerender({ inactive: undefined });
	await trigger().click();
	await expect.element(content()).toBeVisible();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('a tooltip in the dialog renders inside it, above the backdrop', async () => {
	await render(DialogHarness, { button: true });
	await trigger().click();

	await close().hover();
	const tooltip = page.getByRole('tooltip');
	await expect.element(tooltip).toBeVisible();
	expect(tooltip.element().parentElement).toBe(dialog());
	const box = tooltip.element().getBoundingClientRect();
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	expect(tooltip.element().contains(hit)).toBe(true);
});

test('the page does not scroll while the dialog is open, and its layout holds', async () => {
	const { rerender } = await render(DialogHarness, { tall: true });
	const html = document.documentElement;
	const style = html.getAttribute('style');
	const overflow = getComputedStyle(html).overflow;
	const width = page.getByTestId('page').element().getBoundingClientRect().width;
	expect(html.scrollHeight).toBeGreaterThan(html.clientHeight);

	await rerender({ open: true });
	await expect.element(content()).toBeVisible();
	expect(getComputedStyle(html).overflow).toBe('hidden');
	expect(page.getByTestId('page').element().getBoundingClientRect().width).toBe(width);

	await rerender({ open: false });
	await expect.element(content()).not.toBeInTheDocument();
	expect(getComputedStyle(html).overflow).toBe(overflow);
	expect(html.getAttribute('style')).toBe(style);
});

test('on a page with a scrollbar, a sheet and the backdrop reach the viewport edge, and the page holds still', async () => {
	// WebKit draws page scrollbars over the page unless they are styled. It styles only scrollbars
	// created after the style, so the page drops its scrollbar once to get a new one.
	const style = document.createElement('style');
	style.textContent =
		'html::-webkit-scrollbar { width: 15px } html::-webkit-scrollbar-thumb { background: gray }';
	document.head.append(style);
	const html = document.documentElement;
	html.style.overflow = 'hidden';
	html.getBoundingClientRect();
	html.style.removeProperty('overflow');
	onTestFinished(() => {
		style.remove();
		html.removeAttribute('dir');
	});
	const box = () => {
		const { left, width } = page.getByTestId('page').element().getBoundingClientRect();
		return { left, width };
	};

	for (const dir of ['ltr', 'rtl']) {
		html.dir = dir;
		const { rerender, unmount } = await render(DialogHarness, { tall: true, side: 'right' });
		const scrollbar = innerWidth - html.clientWidth;
		// Playwright's headless Firefox hides every scrollbar with a user-agent style.
		if (!navigator.userAgent.includes('Firefox')) expect(scrollbar).toBeGreaterThan(0);
		const before = box();

		await rerender({ open: true });
		await expect.element(content()).toBeVisible();
		expect(dialog().getBoundingClientRect().right).toBe(innerWidth);
		expect(document.elementFromPoint(innerWidth - 1, innerHeight / 2)).toBe(dialog());
		expect(box()).toEqual(before);

		await rerender({ open: false });
		await expect.element(content()).not.toBeInTheDocument();
		expect(innerWidth - html.clientWidth).toBe(scrollbar);
		expect(box()).toEqual(before);

		// Both edges of the viewport are backdrop around a centered dialog.
		await rerender({ side: undefined, open: true });
		await expect.element(content()).toBeVisible();
		expect(document.elementFromPoint(1, 1)).toBe(dialog());
		expect(document.elementFromPoint(innerWidth - 1, 1)).toBe(dialog());
		expect(box()).toEqual(before);
		await unmount();
	}
});

test('nested dialogs keep the page locked until the last one closes', async () => {
	await render(DialogHarness, { nested: true });
	const html = document.documentElement;
	const overflow = getComputedStyle(html).overflow;
	await trigger().click();
	await page.getByRole('button', { name: 'Details' }).click();
	await expect.element(page.getByTestId('inner')).toBeVisible();

	await page.getByRole('button', { name: 'Done' }).click();
	await expect.element(page.getByTestId('inner')).not.toBeInTheDocument();
	expect(getComputedStyle(html).overflow).toBe('hidden');

	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
	expect(getComputedStyle(html).overflow).toBe(overflow);
});

test('unmounting an open dialog unlocks the page', async () => {
	const html = document.documentElement;
	const overflow = getComputedStyle(html).overflow;
	const { unmount } = await render(DialogHarness, { open: true });
	await expect.element(content()).toBeVisible();
	expect(getComputedStyle(html).overflow).toBe('hidden');

	await unmount();
	expect(getComputedStyle(html).overflow).toBe(overflow);
});

test('unmounting an open dialog does not call onCloseAutoFocus', async () => {
	const onCloseAutoFocus = vi.fn();
	const { unmount } = await render(DialogHarness, { open: true, onCloseAutoFocus });
	await expect.element(content()).toBeVisible();

	await unmount();
	expect(onCloseAutoFocus).not.toHaveBeenCalled();
});

test('warns in development when the dialog has no title', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const { unmount } = await render(DialogHarness, { open: true });
	await expect.element(content()).toBeVisible();
	await expect.element(page.getByRole('dialog')).toHaveAccessibleName('Rename the snapshot');
	await unmount();

	await render(DialogHarness, { open: true, title: false });
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('add a Dialog.Title');
	expect(dialog().hasAttribute('aria-labelledby')).toBe(false);
});

test('without a description the dialog has no aria-describedby', async () => {
	await render(DialogHarness, { open: true, description: false });
	await expect.element(content()).toBeVisible();
	expect(dialog().hasAttribute('aria-describedby')).toBe(false);
});

test('reduced motion opens and closes at once, even with a duration set', async () => {
	await render(DialogHarness, { duration: 5000, reducedMotion: true });

	await trigger().click();
	await expect.element(content()).toBeVisible();
	expect(own(dialog())).toEqual([]);
	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(DialogHarness, { duration: 5000 });

	await trigger().click();
	await expect.element(content()).toBeVisible();
	expect(own(dialog())).toEqual([]);
	await close().click();
	await expect.element(content()).not.toBeInTheDocument();
});

test('the theme and direction of an ancestor apply inside the dialog', async () => {
	await render(DialogHarness, { open: true, theme: 'graphite', dir: 'rtl' });
	await expect.element(content()).toBeVisible();
	const wrapper = page.getByTestId('page').element();
	const probe = document.createElement('div');
	probe.style.backgroundColor = 'var(--palta-color-surface-overlay)';
	wrapper.append(probe);
	onTestFinished(() => probe.remove());
	const overlay = (element: Element) =>
		getComputedStyle(element).getPropertyValue('--palta-color-surface-overlay');

	expect(overlay(dialog())).not.toBe(overlay(document.documentElement));
	expect(getComputedStyle(dialog()).backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
	expect(dialog().matches(':dir(rtl)')).toBe(true);
});

test('start and end sheets follow the text direction', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		for (const side of ['start', 'end'] as const) {
			const { unmount } = await render(DialogHarness, { side, dir, open: true });
			await expect.element(content()).toBeVisible();
			const box = dialog().getBoundingClientRect();
			const left = (side === 'start') === (dir === 'ltr');
			expect(left ? box.left : box.right).toBe(left ? 0 : innerWidth);
			await unmount();
		}
	}
});

test('a press on the backdrop beside a sheet closes it', async () => {
	await render(DialogHarness, { side: 'right' });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	await press('content', 0.5, 0.5);
	await expect.element(content()).toBeVisible();
	await press('content', -0.05, 0.5);
	await expect.element(content()).not.toBeInTheDocument();
});

test('an open dialog and an open sheet have no axe violations, contrast included', async () => {
	for (const side of [undefined, 'right'] as const) {
		const { container, unmount } = await render(DialogHarness, { side, open: true });
		await expect.element(content()).toBeVisible();

		const results = await axe.run(container);
		expect(results.violations).toEqual([]);
		const contrast = await axe.run(dialog(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});
