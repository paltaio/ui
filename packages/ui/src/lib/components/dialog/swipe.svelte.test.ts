import axe from 'axe-core';
import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { settle } from '../style.test.utils.js';
import DialogHarness from './DialogHarness.test.svelte';
import type { DialogSide } from './types.js';

const trigger = () => page.getByRole('button', { name: 'Rename' });
const content = () => page.getByTestId('content');
const dialog = () => content().element() as HTMLDialogElement;
const state = () => page.getByTestId('state');
const handleSelector = '[data-slot="dialog-handle"]';

const box = () => dialog().getBoundingClientRect();
const backdrop = () => Number(getComputedStyle(dialog(), '::backdrop').opacity);

/** The pixels per step a drag toward each edge moves the pointer, in left-to-right text. */
const toward: Record<DialogSide, [number, number]> = {
	top: [0, -1],
	right: [1, 0],
	bottom: [0, 1],
	left: [-1, 0],
	start: [-1, 0],
	end: [1, 0]
};

/** Waits the given milliseconds of the page's time without yielding, so no event runs between. */
function spin(ms: number) {
	const start = performance.now();
	while (performance.now() - start < ms);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A pointer whose events go straight to an element, pressed at a point of its box given as
 * fractions. Moves are pixels from the press.
 */
function pointer(element: Element, fx = 0.5, fy = 0.5, pointerType = 'touch', pointerId = 1) {
	const rect = element.getBoundingClientRect();
	const x = rect.left + rect.width * fx;
	const y = rect.top + rect.height * fy;
	let dx = 0;
	let dy = 0;
	const send = (type: string) =>
		element.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				pointerId,
				pointerType,
				isPrimary: pointerId === 1,
				button: type === 'pointermove' ? -1 : 0,
				buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
				clientX: x + dx,
				clientY: y + dy
			})
		);
	return {
		down: () => send('pointerdown'),
		async move(toX: number, toY: number) {
			dx = toX;
			dy = toY;
			send('pointermove');
			await tick();
		},
		up: () => send('pointerup'),
		cancel: () => send('pointercancel')
	};
}

/**
 * Drags the sheet `distance` pixels toward its edge from the middle of an element, the pointer
 * resting before the release, so the release has no speed. The first step passes the slop, which
 * the sheet does not follow.
 */
async function drag(side: DialogSide, distance: number, element: Element = dialog(), rtl = false) {
	const [sx, sy] = toward[side];
	const flip = rtl && (side === 'start' || side === 'end') ? -1 : 1;
	const finger = pointer(element);
	finger.down();
	await finger.move(sx * flip * 10, sy * 10);
	await finger.move(sx * flip * (10 + distance), sy * (10 + distance));
	return finger;
}

/** A layer over the viewport, and the target the `mouse` and `touch` commands take for a point on it. */
function viewport() {
	const layer = document.createElement('div');
	layer.dataset.testid = 'viewport';
	layer.style.cssText = 'position: fixed; inset: 0; pointer-events: none';
	document.body.append(layer);
	onTestFinished(() => layer.remove());
	const selector = page.getByTestId('viewport').selector;
	return (x: number, y: number) => ({ selector, x: x / innerWidth, y: y / innerHeight });
}

/** The mouse, moved to a point of the viewport in pixels, and pressed or released there. */
function viewportMouse() {
	const at = viewport();
	onTestFinished(() => commands.mouse({ button: 'up' }));
	return (x: number, y: number, button?: 'down' | 'up') => commands.mouse({ to: at(x, y), button });
}

test('a swipe past a quarter of the sheet toward its edge closes it, on every side and in both directions', async () => {
	const cases: [DialogSide, 'ltr' | 'rtl'][] = [
		['top', 'ltr'],
		['right', 'ltr'],
		['bottom', 'ltr'],
		['left', 'ltr'],
		['start', 'ltr'],
		['end', 'ltr'],
		['start', 'rtl'],
		['end', 'rtl']
	];
	for (const [side, dir] of cases) {
		const onOpenChange = vi.fn();
		const { unmount } = await render(DialogHarness, {
			side,
			dir,
			open: true,
			onOpenChange,
			interactOutsideBehavior: 'ignore',
			escapeKeydownBehavior: 'ignore'
		});
		await expect.element(content()).toBeVisible();
		const rest = box();
		const vertical = side === 'top' || side === 'bottom';
		const size = vertical ? rest.height : rest.width;
		const distance = Math.round(size * 0.4);

		const finger = await drag(side, distance, dialog(), dir === 'rtl');
		const moved = vertical ? box().top - rest.top : box().left - rest.left;
		const [sx, sy] = toward[side];
		const flip = dir === 'rtl' && (side === 'start' || side === 'end') ? -1 : 1;
		expect(moved).toBeCloseTo((vertical ? sy : sx * flip) * distance, 0);
		expect(backdrop()).toBeCloseTo(1 - distance / size, 1);
		await wait(120);
		finger.up();

		await expect.element(content()).not.toBeInTheDocument();
		await expect.element(state()).toHaveTextContent('Closed');
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
		await unmount();
	}
});

test('a short drag springs the sheet back from where it is, and it stays open', async () => {
	await render(DialogHarness, { side: 'bottom', duration: 1000 });
	await trigger().click();
	await settle(dialog());
	const rest = box();
	const distance = Math.round(rest.height * 0.15);

	const finger = await drag('bottom', distance);
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	await wait(120);
	finger.up();
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	await new Promise(requestAnimationFrame);
	await new Promise(requestAnimationFrame);
	const between = box().top - rest.top;
	expect(between).toBeGreaterThan(0);
	expect(between).toBeLessThan(distance);

	await expect.poll(() => box().top, { timeout: 3000 }).toBe(rest.top);
	expect(dialog().style.translate).toBe('');
	expect(backdrop()).toBe(1);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a flick toward the edge closes the sheet from a short drag', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = pointer(dialog());
	finger.down();
	for (const step of [10, 20, 30]) {
		spin(4);
		await finger.move(0, step);
	}
	expect(box().top - rest.top).toBeLessThan(rest.height / 4);
	finger.up();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
});

test('a release that closes the sheet continues from where it is on a spring', async () => {
	await render(DialogHarness, { side: 'bottom', duration: 10000 });
	await trigger().click();
	const node = dialog();
	for (const animation of node.getAnimations({ subtree: true })) animation.finish();
	await settle(node);
	const rest = box();
	const distance = Math.round(rest.height * 0.5);

	const finger = await drag('bottom', distance);
	const fade = backdrop();
	finger.up();
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const running = node
		.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.target === node);
	expect(running).toHaveLength(2);
	for (const animation of running) {
		animation.pause();
		animation.currentTime = 0;
		expect(animation.effect?.getComputedTiming().easing).toMatch(/^linear\(/);
	}
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	expect(backdrop()).toBeCloseTo(fade, 2);

	// Along the way the sheet is where the spring puts it, with no other easing on top.
	for (const animation of running) animation.currentTime = 500;
	const progress = Number(running[0].effect?.getComputedTiming().progress);
	expect(progress).toBeGreaterThan(0);
	expect(progress).toBeLessThan(1);
	expect(box().top - rest.top).toBeCloseTo(distance + (rest.height - distance) * progress, 0);
	expect(backdrop()).toBeCloseTo(fade * (1 - progress), 2);

	for (const animation of running) animation.finish();
	await expect.element(content()).not.toBeInTheDocument();
});

test('a drag away from the edge moves the sheet a few pixels at most', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = pointer(dialog());
	finger.down();
	await finger.move(0, -10);
	await finger.move(0, -60);
	const small = rest.top - box().top;
	await finger.move(0, -300);
	const far = rest.top - box().top;
	expect(small).toBeGreaterThan(0);
	expect(far).toBeGreaterThan(small);
	expect(far).toBeLessThanOrEqual(6);
	expect(backdrop()).toBe(1);

	finger.up();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag that starts on a button or a field, or across the axis, does not move the sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	for (const name of ['Close', 'Name']) {
		const element = page.getByRole(name === 'Close' ? 'button' : 'textbox', { name }).element();
		const finger = pointer(element);
		finger.down();
		await finger.move(0, 10);
		await finger.move(0, 120);
		expect(box()).toEqual(rest);
		finger.up();
	}

	const finger = pointer(dialog());
	finger.down();
	await finger.move(12, 4);
	await finger.move(12, 120);
	expect(box()).toEqual(rest);
	finger.up();
	await expect.element(state()).toHaveTextContent('Open');
});

test('a drag inside a list that can scroll that way does not move the sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true, list: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const list = page.getByTestId('list').element();
	const item = list.querySelector('li')!;
	list.scrollTop = 40;

	let finger = pointer(item);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 80);
	expect(box()).toEqual(rest);
	finger.up();

	// At its top the list cannot scroll toward it, so the drag moves the sheet.
	list.scrollTop = 0;
	finger = pointer(item);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 40);
	expect(box().top - rest.top).toBeCloseTo(30, 0);
	finger.cancel();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a touch inside a scrolled list scrolls it, and the sheet stays', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(DialogHarness, { side: 'bottom', open: true, list: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const list = page.getByTestId('list');
	(list.element() as HTMLElement).scrollTop = 60;
	const selector = list.selector;

	await commands.touch({ type: 'start', to: { selector, x: 0.5, y: 0.3 } });
	for (const y of [0.4, 0.5, 0.6, 0.7])
		await commands.touch({ type: 'move', to: { selector, x: 0.5, y } });
	await commands.touch({ type: 'end' });
	await expect.poll(() => list.element().scrollTop).toBeLessThan(60);
	expect(box()).toEqual(rest);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a touch drag closes the sheet past a quarter of it, and springs it back short of that', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	// In the default viewport touches from the runner miss bands of the page.
	const { innerWidth: width, innerHeight: height } = window;
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(414, 560);
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const at = viewport();
	// In the padding beside the content, where the press lands on the sheet itself.
	const x = rest.left + 8;
	const y = rest.top + rest.height / 2;
	const cancels = vi.fn();
	document.addEventListener('pointercancel', cancels, true);
	onTestFinished(() => document.removeEventListener('pointercancel', cancels, true));

	// The first touches after a render can miss the page, so tap until one lands.
	const pressed = vi.fn();
	dialog().addEventListener('pointerdown', pressed);
	await expect
		.poll(
			async () => {
				await commands.touch({ type: 'start', to: at(x, y) });
				await commands.touch({ type: 'end' });
				return pressed.mock.calls.length;
			},
			{ timeout: 5000, interval: 100 }
		)
		.toBeGreaterThan(0);

	/** Drags a finger down by `distance` pixels in steps, then rests it before the release. */
	async function swipe(distance: number) {
		const first = 10;
		await commands.touch({ type: 'start', to: at(x, y) });
		await commands.touch({ type: 'move', to: at(x, y + first) });
		// The first move passes the slop, and from there the sheet follows the finger.
		const followed = box().top;
		for (let moved = first + 10; moved < distance; moved += 10)
			await commands.touch({ type: 'move', to: at(x, y + moved) });
		await commands.touch({ type: 'move', to: at(x, y + distance) });
		expect(Math.abs(box().top - followed - (distance - first))).toBeLessThan(1.5);
		await wait(120);
		await commands.touch({ type: 'end' });
	}

	await swipe(Math.round(rest.height * 0.15));
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');

	await swipe(Math.round(rest.height * 0.5));
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(cancels).not.toHaveBeenCalled();
});

test('a press of a pointer whose release was lost starts afresh, and puts back a dragged sheet', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const field = page.getByRole('textbox', { name: 'Name' }).element();

	// No release reaches the sheet after either press.
	pointer(dialog(), 0.5, 0.2).down();
	await drag('bottom', 60);
	expect(box().top - rest.top).toBeCloseTo(60, 0);

	const finger = pointer(field);
	finger.down();
	await expect.poll(() => box().top).toBe(rest.top);
	await finger.move(0, 10);
	await finger.move(0, 120);
	expect(box()).toEqual(rest);
	finger.up();

	const next = await drag('bottom', 40);
	expect(box().top - rest.top).toBeCloseTo(40, 0);
	next.cancel();
	await expect.poll(() => box().top).toBe(rest.top);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a swipe close that the app refuses puts the sheet back', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { side: 'bottom', open: true, hold: true, onOpenChange });
	await expect.element(content()).toBeVisible();
	const rest = box();

	const finger = await drag('bottom', Math.round(rest.height / 2));
	await wait(120);
	finger.up();
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	await tick();
	expect(box()).toEqual(rest);
	expect(dialog().hasAttribute('data-swiped')).toBe(false);
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(state()).toHaveTextContent('Open');
});

test('a mouse drag on text leaves the selection to the browser and the sheet in place', async () => {
	await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const mouse = viewportMouse();
	const description = content().getByRole('paragraph').element();
	const range = document.createRange();
	range.selectNodeContents(description.firstChild!);
	const line = range.getClientRects()[0];
	const x = line.left + 2;
	const y = line.top + line.height / 2;
	const starts: Event[] = [];
	const record = (event: Event) => starts.push(event);
	document.addEventListener('selectstart', record);
	onTestFinished(() => document.removeEventListener('selectstart', record));

	await mouse(x, y, 'down');
	await mouse(x, y + 12);
	await mouse(x, y + 60);
	expect(box()).toEqual(rest);
	expect(starts.length).toBeGreaterThan(0);
	expect(starts.filter((event) => event.defaultPrevented)).toEqual([]);
	await mouse(x, y + 60, 'up');
	await expect.element(state()).toHaveTextContent('Open');
});

test('a mouse drag from the grab bar closes the sheet, and no click follows', async () => {
	await render(DialogHarness, { side: 'bottom', handle: true, open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const mouse = viewportMouse();
	const bar = dialog().querySelector(handleSelector)!.getBoundingClientRect();
	const x = bar.left + bar.width / 2;
	const y = bar.top + bar.height / 2;
	const click = vi.fn();
	document.addEventListener('click', click, true);
	onTestFinished(() => document.removeEventListener('click', click, true));

	await mouse(x, y, 'down');
	await mouse(x, y + 10);
	await mouse(x, y + 10 + rest.height / 2);
	// The mouse lands on whole pixels in some engines.
	expect(Math.abs(box().top - rest.top - rest.height / 2)).toBeLessThan(1.5);
	expect(document.getSelection()?.toString()).toBe('');
	await wait(120);
	await mouse(x, y + 10 + rest.height / 2, 'up');
	await expect.element(content()).not.toBeInTheDocument();
	await wait(50);
	expect(click).not.toHaveBeenCalled();
});

test('a cancelled pointer, a second pointer, or a close from elsewhere ends the drag', async () => {
	const { unmount } = await render(DialogHarness, { side: 'bottom', open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	let finger = await drag('bottom', 60);
	finger.cancel();
	await tick();
	expect(box()).toEqual(rest);
	await finger.move(0, 200);
	expect(box()).toEqual(rest);

	finger = await drag('bottom', 60);
	pointer(dialog(), 0.5, 0.5, 'touch', 2).down();
	await tick();
	expect(box()).toEqual(rest);
	await finger.move(0, 200);
	finger.up();
	expect(box()).toEqual(rest);
	await expect.element(state()).toHaveTextContent('Open');

	await unmount();
	const { rerender } = await render(DialogHarness, { side: 'bottom', duration: 10000 });
	await trigger().click();
	const node = dialog();
	for (const animation of node.getAnimations({ subtree: true })) animation.finish();
	await settle(node);
	finger = await drag('bottom', 60);
	await rerender({ open: false });
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const running = node
		.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.target === node);
	for (const animation of running) {
		animation.pause();
		animation.currentTime = 0;
	}
	expect(box().top - rest.top).toBeCloseTo(60, 0);
	await finger.move(0, 200);
	expect(box().top - rest.top).toBeCloseTo(60, 0);
	for (const animation of running) animation.finish();
	await expect.element(content()).not.toBeInTheDocument();
});

test('with swipe={false}, or on a centered dialog, a drag does nothing', async () => {
	for (const props of [{ side: 'bottom' as const, swipe: false }, { side: undefined }]) {
		const { unmount } = await render(DialogHarness, { ...props, open: true });
		await expect.element(content()).toBeVisible();
		const rest = box();

		const finger = await drag('bottom', 200);
		expect(box()).toEqual(rest);
		expect(dialog().style.translate).toBe('');
		finger.up();
		await expect.element(state()).toHaveTextContent('Open');
		await unmount();
	}
});

test('the grab bar shows on the inner edge of a top or bottom sheet with handle, which gets round inner corners', async () => {
	const sides = [undefined, 'top', 'right', 'bottom', 'left', 'start', 'end'] as const;
	for (const side of sides) {
		for (const handle of [false, true]) {
			const { unmount } = await render(DialogHarness, { side, handle, open: true });
			await expect.element(content()).toBeVisible();
			const node = dialog();
			const bar = node.querySelector(handleSelector);
			const style = getComputedStyle(node);
			const corners = [
				style.borderTopLeftRadius,
				style.borderTopRightRadius,
				style.borderBottomRightRadius,
				style.borderBottomLeftRadius
			];
			const radius = style.getPropertyValue('--palta-radius-lg').trim();
			if (side === 'top') expect(corners).toEqual(['0px', '0px', radius, radius]);
			else if (side === 'bottom') expect(corners).toEqual([radius, radius, '0px', '0px']);
			else if (side) expect(corners).toEqual(['0px', '0px', '0px', '0px']);
			else expect(corners).toEqual(Array(4).fill(radius));

			if (!handle || (side !== 'top' && side !== 'bottom')) {
				expect(bar).toBeNull();
				await unmount();
				continue;
			}
			expect(bar?.getAttribute('aria-hidden')).toBe('true');
			const rect = bar!.getBoundingClientRect();
			const sheet = node.getBoundingClientRect();
			expect(rect.width).toBeGreaterThan(rect.height);
			expect(rect.width).toBeLessThan(sheet.width / 4);
			expect(rect.left + rect.width / 2).toBeCloseTo(sheet.left + sheet.width / 2, 0);
			const inset = side === 'bottom' ? rect.top - sheet.top : sheet.bottom - rect.bottom;
			expect(inset).toBeGreaterThan(0);
			expect(inset).toBeLessThan(16);
			await unmount();
		}
	}
});

test('under reduced motion the sheet follows the pointer and settles or closes at once', async () => {
	await render(DialogHarness, { side: 'bottom', duration: 5000, reducedMotion: true, open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();

	let finger = await drag('bottom', 30);
	expect(box().top - rest.top).toBeCloseTo(30, 0);
	finger.up();
	await tick();
	expect(box()).toEqual(rest);

	finger = await drag('bottom', Math.round(rest.height / 2));
	await wait(120);
	finger.up();
	await expect.element(content()).not.toBeInTheDocument();
});

test('a swipe that closes the sheet returns focus to the trigger', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { side: 'right', onOpenChange });
	await trigger().click();
	await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();

	const finger = await drag('right', Math.round(box().width / 2));
	await wait(120);
	finger.up();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('an open bottom sheet with a grab bar has no axe violations in either theme', async () => {
	for (const theme of [undefined, 'graphite']) {
		const { container, unmount } = await render(DialogHarness, {
			side: 'bottom',
			handle: true,
			open: true,
			theme
		});
		await expect.element(content()).toBeVisible();

		const results = await axe.run(container);
		expect(results.violations).toEqual([]);
		const contrast = await axe.run(dialog(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		await unmount();
	}
});
