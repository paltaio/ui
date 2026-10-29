import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame } from '../shared.test.utils.js';
import { finish, opacity, seek } from '../style.test.utils.js';
import DialogHarness from './DialogHarness.test.svelte';
import { backdrop, close, content, dialog, own, state, trigger } from './dialog.test.utils.js';

/**
 * The transitions of the dialog and its backdrop once they run, with every animation on the two
 * paused, the empty one of an exit included.
 */
async function transitions(node: HTMLDialogElement, after: Animation[] = []) {
	const find = () =>
		own(node).filter(
			(animation): animation is CSSTransition =>
				animation instanceof CSSTransition && !after.includes(animation)
		);
	await expect.poll(() => find().length).toBeGreaterThan(0);
	for (const animation of own(node)) animation.pause();
	return find();
}

/** Ends every animation of the dialog and its backdrop, which ends an exit. */
const end = (node: HTMLDialogElement) => finish(own(node));

/** Waits for the transitions a change starts, then ends them and the exit, if any. */
async function complete(node: HTMLDialogElement, after: Animation[] = []) {
	await transitions(node, after);
	end(node);
}

/**
 * The property, duration and easing of each transition, sorted by property. The backdrop's opacity
 * is one of two `opacity` transitions on a dialog that fades: WebKit names no pseudo-element.
 */
const timing = (moving: CSSTransition[]) =>
	moving
		.map((transition) => {
			const { duration, easing } = transition.effect?.getComputedTiming() ?? {};
			return { property: transition.transitionProperty, duration, easing };
		})
		.sort((a, b) => a.property.localeCompare(b.property));

test('opening fades and lifts the dialog in while the backdrop fades in', async () => {
	await render(DialogHarness, { duration: 10000 });
	await trigger().click();
	const node = dialog();
	const moving = await transitions(node);
	expect(timing(moving).map(({ property }) => property)).toEqual([
		'opacity',
		'opacity',
		'scale',
		'translate'
	]);

	seek(moving, 1);
	const rest = node.getBoundingClientRect();
	seek(moving, 0);
	expect(opacity(node)).toBe(0);
	expect(backdrop(node)).toBe(0);
	expect(node.getBoundingClientRect().top).toBeGreaterThan(rest.top);
	seek(moving, 0.5);
	for (const value of [opacity(node), backdrop(node)]) {
		expect(value).toBeGreaterThan(0);
		expect(value).toBeLessThan(1);
	}

	end(node);
	await expect.poll(() => own(node)).toEqual([]);
	expect(opacity(node)).toBe(1);
	expect(backdrop(node)).toBe(1);
	expect(node.getBoundingClientRect()).toEqual(rest);
});

test('closing keeps the dialog modal and inert until its exit ends', async () => {
	await render(DialogHarness, { duration: 10000 });
	await trigger().click();
	const node = dialog();
	await complete(node);
	await expect.poll(() => own(node)).toEqual([]);

	await close().click();
	const moving = await transitions(node);
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.element(state()).toHaveTextContent('Closed');
	seek(moving, 0.5);
	expect(node.open).toBe(true);
	expect(node.matches(':modal')).toBe(true);
	expect(node.inert).toBe(true);
	expect(getComputedStyle(node).pointerEvents).toBe('none');
	for (const value of [opacity(node), backdrop(node)]) {
		expect(value).toBeGreaterThan(0);
		expect(value).toBeLessThan(1);
	}
	seek(moving, 0.99);
	await new Promise(requestAnimationFrame);
	expect(node.open).toBe(true);

	end(node);
	await expect.element(content()).not.toBeInTheDocument();
	expect(node.open).toBe(false);
	await expect.element(trigger()).toHaveFocus();
});

test('closing while opening, and opening while closing, go on from where the dialog is', async () => {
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
		const opening = await transitions(node());
		seek(opening, 0.5);
		const half = look();
		expect(half.backdrop).toBeLessThan(0.9);

		await userEvent.keyboard('{Escape}');
		await expect.element(content()).toHaveAttribute('data-state', 'closed');
		const closing = await transitions(node(), opening);
		seek(closing, 0);
		expectNear(look(), half);
		seek(closing, 0.5);
		const quarter = look();
		expect(quarter.backdrop).toBeLessThan(half.backdrop);

		await rerender({ open: true });
		await expect.element(content()).toHaveAttribute('data-state', 'open');
		const reopening = await transitions(node(), closing);
		seek(reopening, 0);
		expectNear(look(), quarter);
		end(node());
		await expect.poll(() => own(node())).toEqual([]);
		expect(node().matches(':modal')).toBe(true);

		await rerender({ open: false });
		await complete(node());
		await expect.element(content()).not.toBeInTheDocument();
		await unmount();
	}
});

test('a close that turns an open around stays modal until its exit ends, then gives focus back', async () => {
	await render(DialogHarness, { duration: 10000, easing: 'linear' });
	await trigger().click();
	const node = dialog();
	const opening = await transitions(node);
	seek(opening, 0.3);

	await close().click();
	finish(await transitions(node, opening));
	await frame();
	await frame();
	expect(node.open).toBe(true);
	expect(node.matches(':modal')).toBe(true);

	end(node);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
});

test('an endless animation inside the dialog does not hold it open', async () => {
	await render(DialogHarness, { duration: 10000, busy: true });
	await trigger().click();
	const node = dialog();
	await complete(node);
	expect(
		node.querySelector('[data-slot="spinner"]')?.getAnimations({ subtree: true })
	).toHaveLength(1);

	await close().click();
	await complete(node);
	await expect.element(content()).not.toBeInTheDocument();
});

test('opening again while the dialog closes keeps it open', async () => {
	const { rerender } = await render(DialogHarness, { duration: 10000, open: true });
	const node = dialog();
	await complete(node);
	await expect.poll(() => own(node)).toEqual([]);

	await rerender({ open: false });
	const closing = await transitions(node);
	seek(closing, 0.5);
	await rerender({ open: true });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await complete(node, closing);
	await expect.poll(() => own(node)).toEqual([]);
	expect(node.isConnected).toBe(true);
	expect(node.matches(':modal')).toBe(true);
	expect(node.inert).toBe(false);
	expect(opacity(node)).toBe(1);
});

test('opening again while the dialog closes does not call onCloseAutoFocus, and the next close calls it', async () => {
	const onCloseAutoFocus = vi.fn();
	const { rerender } = await render(DialogHarness, {
		duration: 10000,
		open: true,
		onCloseAutoFocus
	});
	const node = dialog();
	await complete(node);
	await expect.poll(() => own(node)).toEqual([]);

	await rerender({ open: false });
	const closing = await transitions(node);
	seek(closing, 0.5);
	await rerender({ open: true });
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await complete(node, closing);
	await expect.poll(() => own(node)).toEqual([]);
	expect(onCloseAutoFocus).not.toHaveBeenCalled();

	await rerender({ open: false });
	await complete(node);
	await expect.element(content()).not.toBeInTheDocument();
	expect(onCloseAutoFocus).toHaveBeenCalled();
});

test('duration and easing time the dialog and backdrop transitions in both directions', async () => {
	await render(DialogHarness, { duration: 5000, easing: 'linear' });
	const expected = ['opacity', 'opacity', 'scale', 'translate'].map((property) => ({
		property,
		duration: 5000,
		easing: 'linear'
	}));

	await trigger().click();
	const opening = await transitions(dialog());
	expect(timing(opening)).toEqual(expected);
	end(dialog());
	await expect.poll(() => own(dialog())).toEqual([]);

	await close().click();
	const closing = await transitions(dialog());
	expect(timing(closing)).toEqual(expected);
	end(dialog());
	await expect.element(content()).not.toBeInTheDocument();
});

test('by default the dialog and backdrop open with the enter easing and close with the standard one', async () => {
	await render(DialogHarness, { duration: 10000 });
	const probe = document.createElement('span');
	document.body.append(probe);
	onTestFinished(() => probe.remove());
	const ease = (token: string) => {
		probe.style.transitionTimingFunction = `var(${token})`;
		return getComputedStyle(probe).transitionTimingFunction;
	};
	const easings = (moving: CSSTransition[]) => [
		...new Set(timing(moving).map(({ easing }) => easing))
	];
	expect(ease('--palta-ease-standard')).not.toBe(ease('--palta-ease-enter'));

	await trigger().click();
	const node = dialog();
	const opening = await transitions(node);
	expect(opening).toHaveLength(4);
	expect(easings(opening)).toEqual([ease('--palta-ease-enter')]);
	end(node);
	await expect.poll(() => own(node)).toEqual([]);

	await close().click();
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	const closing = await transitions(node);
	expect(closing).toHaveLength(4);
	expect(easings(closing)).toEqual([ease('--palta-ease-standard')]);
	end(node);
	await expect.element(content()).not.toBeInTheDocument();
});

test('a nested dialog keeps its own timing', async () => {
	await render(DialogHarness, { duration: 5000, nested: true });
	await trigger().click();
	await complete(dialog());
	await page.getByRole('button', { name: 'Details' }).click();
	const inner = page.getByTestId('inner').element() as HTMLDialogElement;
	const moving = await transitions(inner);

	expect(moving.length).toBeGreaterThan(0);
	for (const { duration } of timing(moving)) expect(duration).not.toBe(5000);
	end(inner);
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
		const moving = await transitions(node);
		await expect.element(content()).toHaveAttribute('data-side', side);
		expect(timing(moving).map(({ property }) => property)).toEqual(['opacity', 'translate']);

		seek(moving, 0);
		expect(outside(node.getBoundingClientRect())).toBe(true);
		end(node);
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
