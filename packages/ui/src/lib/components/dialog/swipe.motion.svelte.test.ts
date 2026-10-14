import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, wait } from '../shared.test.utils.js';
import { settle } from '../style.test.utils.js';
import DialogHarness from './DialogHarness.test.svelte';
import {
	backdrop,
	box,
	close,
	content,
	dialog,
	drag,
	handleSelector,
	own,
	pointer,
	state,
	trigger,
	viewport,
	viewportMouse
} from './dialog.test.utils.js';

/** Waits the given milliseconds of the page's time without yielding, so no event runs between. */
function spin(ms: number) {
	const start = performance.now();
	while (performance.now() - start < ms);
}

/**
 * The sheet's translate transition, and every animation of the dialog and its backdrop, the empty
 * one of an exit included, paused once the transitions run.
 */
async function slide(node: HTMLDialogElement) {
	const find = () =>
		own(node).find(
			(animation): animation is CSSTransition =>
				animation instanceof CSSTransition &&
				!(animation.effect as KeyframeEffect).pseudoElement &&
				animation.transitionProperty === 'translate'
		);
	await expect.poll(find).toBeDefined();
	const all = own(node);
	for (const animation of all) animation.pause();
	return { translate: find() as CSSTransition, all };
}

/**
 * Opens the bottom sheet of a harness with a duration, and waits for it to come to rest and for
 * the end of its entry to be sent, which a drag waits for.
 */
async function openSheet(duration: number) {
	const result = await render(DialogHarness, { side: 'bottom', duration });
	await trigger().click();
	const node = dialog();
	for (const animation of (await slide(node)).all) animation.finish();
	await settle(node);
	await frame();
	await frame();
	return { ...result, node, rest: box() };
}

test('a short drag springs the sheet back from where it is, and it stays open', async () => {
	const { rest } = await openSheet(1000);
	const distance = Math.round(rest.height * 0.15);

	const finger = await drag('bottom', distance);
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	await expect.element(content()).toHaveAttribute('data-dragging');
	await wait(120);
	finger.up();
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	// Frame by frame the sheet goes back from where it was let go, with no jump and no pass.
	const offsets: number[] = [];
	for (let i = 0; i < 20; i++) {
		await frame();
		offsets.push(box().top - rest.top);
	}
	expect(offsets[0]).toBeGreaterThan(distance * 0.75);
	expect(offsets.some((offset) => offset > 0.5 && offset < distance - 0.5)).toBe(true);
	for (const [i, offset] of offsets.entries()) {
		expect(offset, `frame ${i}`).toBeGreaterThanOrEqual(0);
		expect(offset, `frame ${i}`).toBeLessThanOrEqual(i === 0 ? distance : offsets[i - 1] + 0.01);
	}
	await expect.element(content()).not.toHaveAttribute('data-dragging');
	const { duration, easing } = (
		own(dialog()).find((animation) => animation instanceof CSSTransition) as CSSTransition
	).effect!.getComputedTiming();
	expect(duration).toBe(1000);
	expect(easing).toMatch(/^linear\(/);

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
	const { node, rest } = await openSheet(10000);
	const distance = Math.round(rest.height * 0.5);

	const finger = await drag('bottom', distance);
	const fade = backdrop();
	finger.up();
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const { translate, all } = await slide(node);
	const timing = translate.effect!.getComputedTiming();
	expect(timing.duration).toBe(10000);
	expect(timing.easing).toMatch(/^linear\(/);
	translate.currentTime = 0;
	expect(box().top - rest.top).toBeCloseTo(distance, 0);
	expect(backdrop()).toBeCloseTo(fade, 2);

	// Along the way the sheet and the backdrop are where the spring puts them.
	for (const animation of all) animation.currentTime = 500;
	const progress = Number(translate.effect?.getComputedTiming().progress);
	expect(progress).toBeGreaterThan(0);
	expect(progress).toBeLessThan(1);
	expect(box().top - rest.top).toBeCloseTo(distance + (rest.height - distance) * progress, 0);
	expect(backdrop()).toBeCloseTo(fade * (1 - progress), 2);
	expect(node.open).toBe(true);

	for (const animation of all) animation.finish();
	await expect.element(content()).not.toBeInTheDocument();
});

test('a short drag pulled back fast toward rest settles there without passing it', async () => {
	const { node, rest } = await openSheet(1000);

	const finger = pointer(node);
	finger.down();
	await finger.move(0, 10);
	await finger.move(0, 100);
	for (const step of [90, 80, 70, 60, 50]) {
		spin(4);
		await finger.move(0, step);
	}
	expect(box().top - rest.top).toBeCloseTo(40, 0);
	finger.up();
	const { translate } = await slide(node);
	for (let time = 0; time <= 1000; time += 10) {
		translate.currentTime = time;
		expect(box().top - rest.top, `${time} ms after the release`).toBeGreaterThanOrEqual(-0.5);
	}
	translate.finish();
	expect(box()).toEqual(rest);
	await expect.element(state()).toHaveTextContent('Open');
});

test('a press while the sheet still moves does not drag it', async () => {
	await render(DialogHarness, { side: 'bottom', duration: 10000 });
	await trigger().click();
	const node = dialog();
	const { translate, all } = await slide(node);
	translate.currentTime = 5000;
	await frame();
	await frame();
	const before = box();
	const finger = await drag('bottom', 60);
	finger.up();
	expect(box()).toEqual(before);
	await expect.element(content()).not.toHaveAttribute('data-dragging');

	for (const animation of all) animation.finish();
	await settle(node);
	await frame();
	await frame();
	const rest = box();
	const next = await drag('bottom', 60);
	expect(box().top - rest.top).toBeCloseTo(60, 0);
	next.cancel();
});

test('after a drag springs the sheet back, a close runs with the standard easing', async () => {
	const { node } = await openSheet(10000);
	const probe = document.createElement('span');
	document.body.append(probe);
	onTestFinished(() => probe.remove());
	probe.style.transitionTimingFunction = 'var(--palta-ease-standard)';
	const standard = getComputedStyle(probe).transitionTimingFunction;

	const finger = await drag('bottom', 40);
	await wait(120);
	finger.up();
	const settling = await slide(node);
	expect(settling.translate.effect?.getComputedTiming().easing).toMatch(/^linear\(/);
	for (const animation of settling.all) animation.finish();
	await settle(node);
	await frame();

	await close().click();
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await slide(node);
	expect(closing.translate.effect?.getComputedTiming().easing).toBe(standard);
	for (const animation of closing.all) animation.finish();
	await expect.element(content()).not.toBeInTheDocument();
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

test('a mouse drag from the grab bar closes the sheet, and no click follows', async () => {
	await render(DialogHarness, { side: 'bottom', handle: true, open: true });
	await expect.element(content()).toBeVisible();
	const rest = box();
	const mouse = viewportMouse();
	const bar = dialog().querySelector(handleSelector)!.getBoundingClientRect();
	const x = bar.left + bar.width / 2;
	const y = bar.top + bar.height / 2;
	// Any click that reaches an element, the grab bar or the dialog included, bubbles here.
	const click = vi.fn();
	document.addEventListener('click', click);
	onTestFinished(() => document.removeEventListener('click', click));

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
	const { node, rerender } = await openSheet(10000);
	finger = await drag('bottom', 60);
	// Drawn where the drag put it, as between real pointer moves.
	await frame();
	await rerender({ open: false });
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.element(content()).not.toHaveAttribute('data-dragging');
	const { translate, all } = await slide(node);
	translate.currentTime = 0;
	expect(box().top - rest.top).toBeCloseTo(60, 0);
	await finger.move(0, 200);
	expect(box().top - rest.top).toBeCloseTo(60, 0);
	for (const animation of all) animation.finish();
	await expect.element(content()).not.toBeInTheDocument();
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
