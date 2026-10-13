import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DialogHarness from './DialogHarness.test.svelte';
import { close, content, dialog, own, state, trigger } from './dialog.test.utils.js';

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
