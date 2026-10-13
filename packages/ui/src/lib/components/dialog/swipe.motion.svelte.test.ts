import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { settle } from '../style.test.utils.js';
import DialogHarness from './DialogHarness.test.svelte';
import {
	backdrop,
	box,
	content,
	dialog,
	drag,
	handleSelector,
	pointer,
	state,
	trigger,
	viewport,
	viewportMouse,
	wait
} from './dialog.test.utils.js';

/** Waits the given milliseconds of the page's time without yielding, so no event runs between. */
function spin(ms: number) {
	const start = performance.now();
	while (performance.now() - start < ms);
}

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
