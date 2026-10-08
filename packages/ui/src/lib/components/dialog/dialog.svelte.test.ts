import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DialogHarness from './DialogHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Rename' });
const content = () => page.getByTestId('content');
const dialog = () => content().element() as HTMLDialogElement;
const field = () => page.getByRole('textbox', { name: 'Name' });
const close = () => page.getByRole('button', { name: 'Close' });
const state = () => page.getByTestId('state');

/** Presses and releases the mouse at a point of an element's box, given as fractions of it. */
async function press(testId: string, x: number, y: number) {
	const selector = page.getByTestId(testId).selector;
	onTestFinished(() => commands.mouse({ button: 'up' }));
	await commands.mouse({ to: { selector, x, y }, button: 'down' });
	await commands.mouse({ button: 'up' });
}

/** The animations of the dialog and its backdrop, without those of elements inside it. */
const own = (node: HTMLDialogElement) =>
	node
		.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.target === node);

/** The running animations of the dialog and its backdrop, paused, once the dialog started them. */
async function animations(node: HTMLDialogElement) {
	await expect.poll(() => own(node).length).toBe(2);
	const running = own(node);
	for (const animation of running) animation.pause();
	return running;
}

/** Puts paused animations at a fraction of their duration. */
function seek(running: Animation[], fraction: number) {
	for (const animation of running) {
		animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
	}
}

const finish = (running: Animation[]) => {
	for (const animation of running) animation.finish();
};

const opacity = (element: Element) => Number(getComputedStyle(element).opacity);
const backdrop = (element: Element) => Number(getComputedStyle(element, '::backdrop').opacity);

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

test('focus moves to the first field inside, and back to the trigger on close', async () => {
	await render(DialogHarness);

	await trigger().click();
	await expect.element(field()).toHaveFocus();
	await userEvent.tab();
	await expect.element(close()).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('with nothing focusable inside, the dialog itself has focus', async () => {
	await render(DialogHarness, { controls: false });

	await trigger().click();
	await expect.element(content()).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(trigger()).toHaveFocus();
});

test('Escape closes the dialog and reports it', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
});

test('with escapeKeydownBehavior="ignore" Escape keeps the dialog open until the browser closes it', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { escapeKeydownBehavior: 'ignore', onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();
	const node = dialog();

	await userEvent.keyboard('{Escape}');
	expect(node.open).toBe(true);
	await expect.element(state()).toHaveTextContent('Open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);

	// Without a click or a key other than Escape in between, browsers let a page keep a dialog
	// open on Escape only so many times, then close it anyway.
	for (let presses = 0; node.open && presses < 5; presses++) {
		await userEvent.keyboard('{Escape}');
		if (node.open) await expect.element(state()).toHaveTextContent('Open');
	}
	expect(node.open).toBe(false);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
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

test('opening fades and lifts the dialog in while the backdrop fades in', async () => {
	await render(DialogHarness, { duration: 10000 });
	await trigger().click();
	const node = dialog();
	const running = await animations(node);

	seek(running, 1);
	const rest = node.getBoundingClientRect();
	seek(running, 0);
	expect(opacity(node)).toBe(0);
	expect(backdrop(node)).toBe(0);
	expect(node.getBoundingClientRect().top).toBeGreaterThan(rest.top);
	seek(running, 0.5);
	for (const value of [opacity(node), backdrop(node)]) {
		expect(value).toBeGreaterThan(0);
		expect(value).toBeLessThan(1);
	}

	finish(running);
	await expect.poll(() => own(node)).toEqual([]);
	expect(opacity(node)).toBe(1);
	expect(node.getBoundingClientRect()).toEqual(rest);
});

test('closing keeps the dialog modal until its exit animation and the backdrop end', async () => {
	await render(DialogHarness, { duration: 10000 });
	await trigger().click();
	const node = dialog();
	finish(await animations(node));
	await expect.poll(() => own(node)).toEqual([]);

	await close().click();
	const running = await animations(node);
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.element(state()).toHaveTextContent('Closed');
	expect(node.open).toBe(true);
	expect(node.matches(':modal')).toBe(true);
	seek(running, 0.5);
	for (const value of [opacity(node), backdrop(node)]) {
		expect(value).toBeGreaterThan(0);
		expect(value).toBeLessThan(1);
	}

	running[0].finish();
	expect(node.open).toBe(true);
	running[1].finish();
	await expect.element(content()).not.toBeInTheDocument();
	expect(node.open).toBe(false);
	await expect.element(trigger()).toHaveFocus();
});

test('closing while opening, and opening while closing, go on from where the animations got to', async () => {
	for (const side of [undefined, 'right'] as const) {
		const { rerender, unmount } = await render(DialogHarness, {
			side,
			duration: 10000,
			easing: 'linear'
		});
		const node = dialog;
		const look = () => ({
			opacity: opacity(node()),
			backdrop: backdrop(node()),
			left: node().getBoundingClientRect().left
		});
		const expectNear = (now: ReturnType<typeof look>, before: ReturnType<typeof look>) => {
			expect(now.opacity).toBeCloseTo(before.opacity, 1);
			expect(now.backdrop).toBeCloseTo(before.backdrop, 1);
			expect(Math.abs(now.left - before.left)).toBeLessThan(4);
		};

		await trigger().click();
		const opening = await animations(node());
		seek(opening, 0.5);
		const half = look();
		expect(half.backdrop).toBeLessThan(0.9);

		await userEvent.keyboard('{Escape}');
		await expect.element(content()).toHaveAttribute('data-state', 'closed');
		const closing = await animations(node());
		expectNear(look(), half);
		seek(closing, 0.75);
		const quarter = look();
		expect(quarter.backdrop).toBeLessThan(half.backdrop);

		await rerender({ open: true });
		await expect.element(content()).toHaveAttribute('data-state', 'open');
		const reopening = await animations(node());
		expectNear(look(), quarter);
		finish(reopening);
		await expect.poll(() => own(node())).toEqual([]);

		await rerender({ open: false });
		finish(await animations(node()));
		await expect.element(content()).not.toBeInTheDocument();
		await unmount();
	}
});

test('an endless animation inside the dialog does not hold it open', async () => {
	await render(DialogHarness, { duration: 10000, busy: true });
	await trigger().click();
	const node = dialog();
	finish(await animations(node));
	expect(
		node.querySelector('[data-slot="spinner"]')?.getAnimations({ subtree: true })
	).toHaveLength(1);

	await close().click();
	finish(await animations(node));
	await expect.element(content()).not.toBeInTheDocument();
});

test('opening again while the dialog closes keeps it open', async () => {
	const { rerender } = await render(DialogHarness, { duration: 10000, open: true });
	const node = dialog();
	finish(await animations(node));

	await rerender({ open: false });
	const closing = await animations(node);
	seek(closing, 0.5);
	await rerender({ open: true });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	finish(await animations(node));
	await expect.poll(() => own(node)).toEqual([]);
	expect(node.isConnected).toBe(true);
	expect(node.matches(':modal')).toBe(true);
	expect(opacity(node)).toBe(1);
});

test('duration and easing set the dialog and backdrop animations in both directions', async () => {
	await render(DialogHarness, { duration: 5000, easing: 'linear' });
	const timing = (running: Animation[]) =>
		running.map((animation) => {
			const { duration, easing } = animation.effect?.getComputedTiming() ?? {};
			return { duration, easing };
		});
	const expected = [
		{ duration: 5000, easing: 'linear' },
		{ duration: 5000, easing: 'linear' }
	];

	await trigger().click();
	const opening = await animations(dialog());
	expect(timing(opening)).toEqual(expected);
	finish(opening);

	await close().click();
	const closing = await animations(dialog());
	expect(timing(closing)).toEqual(expected);
	finish(closing);
	await expect.element(content()).not.toBeInTheDocument();
});

test('by default the dialog and backdrop open with the enter easing and close with the standard one', async () => {
	await render(DialogHarness, { duration: 10000 });
	const probe = document.createElement('span');
	document.body.append(probe);
	onTestFinished(() => probe.remove());
	const ease = (token: string) => {
		probe.style.animationTimingFunction = `var(${token})`;
		return getComputedStyle(probe).animationTimingFunction;
	};
	const easing = (node: Element) => [
		getComputedStyle(node).animationTimingFunction,
		getComputedStyle(node, '::backdrop').animationTimingFunction
	];
	expect(ease('--palta-ease-standard')).not.toBe(ease('--palta-ease-exit'));

	await trigger().click();
	const node = dialog();
	const opening = await animations(node);
	expect(easing(node)).toEqual(Array(2).fill(ease('--palta-ease-enter')));
	finish(opening);
	await expect.poll(() => own(node)).toEqual([]);

	await close().click();
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await animations(node);
	expect(easing(node)).toEqual(Array(2).fill(ease('--palta-ease-standard')));
	finish(closing);
	await expect.element(content()).not.toBeInTheDocument();
});

test('a nested dialog keeps its own timing', async () => {
	await render(DialogHarness, { duration: 5000, nested: true });
	await trigger().click();
	finish(await animations(dialog()));
	await page.getByRole('button', { name: 'Details' }).click();
	const inner = page.getByTestId('inner').element() as HTMLDialogElement;
	const running = await animations(inner);

	for (const animation of running) {
		expect(animation.effect?.getComputedTiming().duration).not.toBe(5000);
	}
	finish(running);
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

test('a sheet spans its edge and slides in from outside the viewport', async () => {
	const edges = {
		top: (box: DOMRect) => box.bottom <= 0,
		right: (box: DOMRect) => box.left >= innerWidth,
		bottom: (box: DOMRect) => box.top >= innerHeight,
		left: (box: DOMRect) => box.right <= 0
	};
	for (const [side, outside] of Object.entries(edges) as [keyof typeof edges, typeof edges.top][]) {
		const { unmount } = await render(DialogHarness, { side, duration: 10000 });
		await trigger().click();
		const node = dialog();
		const running = await animations(node);
		await expect.element(content()).toHaveAttribute('data-side', side);

		seek(running, 0);
		expect(outside(node.getBoundingClientRect())).toBe(true);
		finish(running);
		await expect.poll(() => own(node)).toEqual([]);

		const box = node.getBoundingClientRect();
		const sheet = parseFloat(getComputedStyle(node).getPropertyValue('--palta-measure-sheet'));
		if (side === 'left' || side === 'right') {
			expect(box.top).toBe(0);
			expect(box.height).toBe(innerHeight);
			expect(box.width).toBe(Math.min(sheet, innerWidth - 48));
			expect(side === 'left' ? box.left : box.right).toBe(side === 'left' ? 0 : innerWidth);
		} else {
			expect(box.left).toBe(0);
			expect(box.width).toBe(innerWidth);
			expect(side === 'top' ? box.top : box.bottom).toBe(side === 'top' ? 0 : innerHeight);
		}
		await unmount();
	}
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
