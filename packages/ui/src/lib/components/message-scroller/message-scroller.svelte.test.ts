import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { frame, frames, hoverStart, start, wait } from '../shared.test.utils.js';
import MessageScrollerHarness from './MessageScrollerHarness.test.svelte';
import {
	awayBy,
	countScrollWrites,
	edgesOf,
	fromEnd,
	message,
	modes,
	parts,
	toEnd,
	topIn,
	withoutScrollAnchoring
} from './message-scroller.test.utils.js';

afterEach(hoverStart);

const maxTop = (viewport: HTMLElement) => viewport.scrollHeight - viewport.clientHeight;

/** Scrolls so the top of message `id` is at the top edge of the viewport. */
async function readFrom(id: number) {
	message(id).scrollIntoView({ block: 'start' });
	await frames(2);
	expect(Math.abs(topIn(parts().viewport, message(id)))).toBeLessThanOrEqual(1);
}

/** A token value as the browser computes it for `property`, read from a probe element. */
function computed(property: 'transitionTimingFunction' | 'transitionDuration', value: string) {
	const probe = document.createElement('div');
	probe.style[property] = value;
	document.body.append(probe);
	const result = getComputedStyle(probe)[property];
	probe.remove();
	return result;
}

/** The items of a computed list value such as `transition-timing-function`, split at top-level commas. */
function items(value: string) {
	const out: string[] = [];
	let depth = 0;
	let current = '';
	for (const char of value) {
		if (char === '(') depth++;
		if (char === ')') depth--;
		if (char === ',' && depth === 0) {
			out.push(current.trim());
			current = '';
		} else current += char;
	}
	out.push(current.trim());
	return out;
}

/** The duration and timing function of the transition on `property`. */
function transitionOf(node: HTMLElement, property: string) {
	const style = getComputedStyle(node);
	const properties = items(style.transitionProperty);
	const index = properties.indexOf(property);
	if (index < 0) throw new Error(`no transition on ${property}`);
	const pick = (list: string[]) => list[index % list.length];
	return {
		duration: pick(items(style.transitionDuration)),
		easing: pick(items(style.transitionTimingFunction))
	};
}

/** Whether a press at the point lands on `node` or inside it. */
const hits = (node: HTMLElement, x: number, y: number) => {
	const hit = document.elementFromPoint(x, y);
	return hit !== null && node.contains(hit);
};

test('renders its parts with their slots, the status region after the children', async () => {
	await render(MessageScrollerHarness, { status: 'Reply started' });
	const { root, area, viewport, start: startRegion, messages, end, jump, status } = parts();
	const content = viewport.querySelector('[data-slot="scroll-area-content"]');

	expect(root.dataset.slot).toBe('message-scroller');
	expect(root.dataset.align).toBe('start');
	expect(root.hasAttribute('data-at-end')).toBe(true);
	expect(area.dataset.orientation).toBe('vertical');
	if (!content) throw new Error('no content wrapper');
	expect([startRegion, messages, end].every((node) => content.contains(node))).toBe(true);
	const follows = (a: Node, b: Node) =>
		Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
	expect(follows(end, startRegion) && follows(startRegion, messages)).toBe(true);
	expect(end.getAttribute('aria-hidden')).toBe('true');
	expect(messages.hasAttribute('role')).toBe(false);
	expect(root.lastElementChild).toBe(status);
	expect(status.getAttribute('role')).toBe('status');
	expect(status.textContent).toBe('Reply started');
	expect(jump.tagName).toBe('BUTTON');
	expect(jump.getAttribute('type')).toBe('button');
	expect(jump.dataset.state).toBe('hidden');
	await expect
		.element(page.getByRole('region', { name: 'Transcript' }))
		.toHaveAttribute('data-slot', 'scroll-area-viewport');
	await expect.poll(() => viewport.tabIndex).toBe(0);
});

test('the status region is visually hidden and keeps its element as its text changes', async () => {
	const { rerender } = await render(MessageScrollerHarness);
	const { status } = parts();

	expect(status.textContent).toBe('');
	const box = status.getBoundingClientRect();
	expect(box.width * box.height).toBeLessThanOrEqual(1);
	await rerender({ status: 'Reply finished' });
	expect(parts().status).toBe(status);
	expect(status.textContent).toBe('Reply finished');
});

test('the transcript is not a live region, and no part is busy', async () => {
	const { component } = await render(MessageScrollerHarness);
	const { root, status } = parts();
	const live = () =>
		[...root.querySelectorAll('[aria-live], [aria-busy], [role="log"], [role="feed"]')].filter(
			(node) => node !== status
		);

	expect(live()).toEqual([]);
	component.chunk();
	component.append();
	await frames(2);
	expect(live()).toEqual([]);
	expect(root.getAttribute('role')).toBe(null);
});

test('the messages show in DOM order from top to bottom', async () => {
	await render(MessageScrollerHarness, { count: 6 });
	const tops = [...parts().messages.querySelectorAll('[data-message]')].map(
		(node) => node.getBoundingClientRect().top
	);

	expect(tops).toHaveLength(6);
	tops.slice(1).forEach((top, i) => expect(top).toBeGreaterThan(tops[i]));
});

test('the end sentinel comes first in the DOM and shows last, takes no room, and catches no press', async () => {
	await render(MessageScrollerHarness);
	const { viewport, start: startRegion, messages, end } = parts();
	const content = viewport.querySelector('[data-slot="scroll-area-content"]');
	if (!content) throw new Error('no content wrapper');
	const column = end.parentElement;

	expect(column?.firstElementChild).toBe(end);
	expect(column?.contains(startRegion) && column.contains(messages)).toBe(true);
	const last = message(40).getBoundingClientRect();
	const box = end.getBoundingClientRect();
	expect(box.bottom, 'the sentinel shows last').toBeGreaterThanOrEqual(last.bottom - 0.5);
	expect(
		Math.abs(content.getBoundingClientRect().bottom - last.bottom),
		'no room after the last message'
	).toBeLessThanOrEqual(1);
	expect(getComputedStyle(end).pointerEvents).toBe('none');
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	expect(hit !== null && message(40).contains(hit), 'a press there reaches the message').toBe(true);
});

test('on mount one scroll write puts the transcript at its end before the first frame', async () => {
	const writes = countScrollWrites();
	let first: { writes: number; fromEnd: number; shown: boolean } | null = null;
	const watch = () => {
		const root = document.querySelector('[data-testid="root"]');
		if (!root) return requestAnimationFrame(watch);
		const { viewport, end } = parts();
		first = {
			writes: writes.length,
			fromEnd: Math.abs(Math.round(fromEnd(viewport, end))),
			shown: message(40).checkVisibility({ opacityProperty: true, visibilityProperty: true })
		};
	};
	requestAnimationFrame(watch);
	await render(MessageScrollerHarness);
	await expect.poll(() => first).not.toBe(null);
	const { viewport } = parts();

	expect(first, 'the first frame after mount').toEqual({ writes: 1, fromEnd: 0, shown: true });
	expect(writes.map(({ kind, target }) => ({ kind, target }))).toEqual([
		{ kind: 'scrollTo', target: viewport }
	]);
});

for (const align of ['start', 'end'] as const) {
	test(`a short transcript sits at the ${align === 'start' ? 'top' : 'bottom'} with align="${align}", and once it outgrows the viewport it is at the end`, async () => {
		const { component } = await render(MessageScrollerHarness, { count: 2, align });
		const { root, viewport, end } = parts();
		const above = () => topIn(viewport, message(1));
		const below = () => edgesOf(viewport).bottom - message(2).getBoundingClientRect().bottom;

		expect(root.dataset.align).toBe(align);
		if (align === 'start') expect(above()).toBeLessThan(below());
		else expect(below()).toBeLessThan(above());
		expect(maxTop(viewport)).toBe(0);

		let last = topIn(viewport, message(1));
		for (let i = 0; i < 10; i++) {
			component.append();
			await frames(2);
			expect(Math.abs(fromEnd(viewport, end)), `message ${i + 3}: from the end`).toBeLessThan(1);
			const now = topIn(viewport, message(1));
			expect(now, `message ${i + 3}: the first message never moves down`).toBeLessThanOrEqual(
				last + 0.5
			);
			last = now;
		}
		expect(maxTop(viewport)).toBeGreaterThan(0);
		expect(root.hasAttribute('data-at-end')).toBe(true);
	});
}

for (const mode of modes) {
	test(`${mode.name}, at the end, growth and new messages keep the end in view, writing only without scroll anchoring`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		const writes = countScrollWrites();
		const { viewport, end } = parts();

		component.chunk(' and a longer answer that wraps onto another line of the message');
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
		component.grow(40, 120);
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
		component.append(3);
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
		if (mode.native) expect(writes).toEqual([]);
		else expect(writes.length, 'one write per growth').toBeLessThanOrEqual(3);
	});

	test(`${mode.name}, at the end, a smaller viewport keeps the end in view`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		await render(MessageScrollerHarness);
		const { root, viewport, end } = parts();

		root.style.blockSize = '250px';
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
		root.style.blockSize = '400px';
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
	});

	test(`${mode.name}, 5px from the end is away: growth leaves the reader where they are`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		const { root, viewport, end, jump } = parts();

		awayBy(viewport, 5);
		await expect.poll(() => root.hasAttribute('data-at-end')).toBe(false);
		await expect.element(jump).toHaveAttribute('data-state', 'visible');
		component.grow(40, 120);
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end) - 125)).toBeLessThanOrEqual(1);
	});

	test(`${mode.name}, away, growth below and new messages move nothing in view, and the end does not come back`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		await readFrom(20);
		const { root, viewport, end } = parts();
		const writes = countScrollWrites();
		const away = fromEnd(viewport, end);

		component.chunk(' and a longer answer that wraps onto another line of the message');
		component.grow(40, 200);
		component.append(2);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		expect(fromEnd(viewport, end)).toBeGreaterThan(away + 290);
		expect(root.hasAttribute('data-at-end')).toBe(false);
		if (mode.native) expect(writes).toEqual([]);
	});

	test(`${mode.name}, away, a message above that changes size moves nothing in view`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		await readFrom(20);
		const { viewport } = parts();

		component.grow(5, 300);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		component.shrink(5);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
	});

	test(`${mode.name}, away, a message in view that grows keeps the topmost message and pushes the rest down`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		await readFrom(20);
		const { viewport } = parts();
		const next = topIn(viewport, message(23));

		component.grow(22, 100);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		expect(topIn(viewport, message(23)) - next).toBeCloseTo(100, 0);

		component.grow(20, 60);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		expect(topIn(viewport, message(23)) - next).toBeCloseTo(160, 0);

		component.shrink(22);
		component.shrink(20);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		expect(topIn(viewport, message(23))).toBeCloseTo(next, 0);
	});

	test(`${mode.name}, away, a smaller viewport keeps the top line in place`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		await render(MessageScrollerHarness);
		await readFrom(20);
		const { root, viewport } = parts();

		root.style.blockSize = '250px';
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		root.style.blockSize = '400px';
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20)))).toBeLessThanOrEqual(1);
		expect(root.hasAttribute('data-at-end')).toBe(false);
	});

	test(`${mode.name}, prepending messages at the very top moves nothing in view`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness);
		const { viewport } = parts();
		viewport.scrollTop = 0;
		await frames(2);
		const first = topIn(viewport, message(1));

		component.prepend(20);
		await frames(3);
		expect(viewport.scrollTop).toBeGreaterThan(0);
		expect(Math.abs(topIn(viewport, message(1)) - first)).toBeLessThanOrEqual(1);
	});

	test(`${mode.name}, prepending messages moves nothing in view`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, { count: 1200 });
		await readFrom(1000);
		const writes = countScrollWrites();
		const { viewport } = parts();

		component.prepend(200);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(1000)))).toBeLessThanOrEqual(1);
		expect(parts().messages.querySelectorAll('[data-message]')).toHaveLength(1400);
		if (mode.native) expect(writes).toEqual([]);
	});

	test(`${mode.name}, "Load older messages" pressed at the top leaves the messages in view, and the button and its focus go up with the start`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		await render(MessageScrollerHarness, { older: true });
		const { viewport, start: startRegion } = parts();
		if (mode.native) expect(getComputedStyle(startRegion).overflowAnchor).toBe('none');
		viewport.scrollTop = 0;
		await frames(2);
		const button = page.getByRole('button', { name: 'Load older messages' });
		const node = button.element() as HTMLElement;
		node.focus();
		expect(node.getBoundingClientRect().top).toBeGreaterThanOrEqual(edgesOf(viewport).top - 0.5);
		const first = topIn(viewport, message(1));

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => parts().messages.querySelectorAll('[data-message]').length).toBe(50);
		await frames(2);
		expect(Math.abs(topIn(viewport, message(1)) - first)).toBeLessThanOrEqual(1);
		expect(node.getBoundingClientRect().bottom).toBeLessThanOrEqual(edgesOf(viewport).top);
		expect(document.activeElement).toBe(node);
	});
}

test('onReachStart runs once the start comes within a viewport height, and again only after the messages change', async () => {
	const onReachStart = vi.fn();
	const { component } = await render(MessageScrollerHarness, { onReachStart });
	const { viewport } = parts();
	const max = maxTop(viewport);
	expect(max).toBeGreaterThan(viewport.clientHeight * 2);

	await frames(3);
	expect(onReachStart).not.toHaveBeenCalled();
	viewport.scrollTop = viewport.clientHeight * 0.75;
	await expect.poll(() => onReachStart.mock.calls.length).toBe(1);

	viewport.scrollTop = 0;
	await frames(3);
	viewport.scrollTop = viewport.clientHeight * 0.5;
	await frames(3);
	toEnd(viewport);
	await frames(3);
	viewport.scrollTop = 0;
	await frames(3);
	expect(onReachStart, 'not again while the messages stay the same').toHaveBeenCalledTimes(1);

	component.prepend(2);
	await expect.poll(() => onReachStart.mock.calls.length).toBe(2);
	await frames(3);
	expect(onReachStart).toHaveBeenCalledTimes(2);
});

test('onReachStart runs at mount when the start is already near', async () => {
	const onReachStart = vi.fn();
	await render(MessageScrollerHarness, { count: 3, onReachStart });

	await expect.poll(() => onReachStart.mock.calls.length).toBe(1);
	await frames(3);
	expect(onReachStart).toHaveBeenCalledTimes(1);
});

test('atEnd, data-at-end and onAtEndChange follow the scroll position', async () => {
	const onAtEndChange = vi.fn();
	const { rerender } = await render(MessageScrollerHarness, { onAtEndChange });
	const { root, viewport } = parts();
	const atEnd = page.getByTestId('at-end');

	await expect.element(atEnd).toHaveTextContent('at the end');
	await frames(3);
	expect(onAtEndChange).not.toHaveBeenCalled();
	awayBy(viewport, 100);
	await expect.element(atEnd).toHaveTextContent('away');
	expect(root.hasAttribute('data-at-end')).toBe(false);
	expect(onAtEndChange.mock.calls).toEqual([[false]]);
	awayBy(viewport, 200);
	await frames(3);
	expect(onAtEndChange.mock.calls).toEqual([[false]]);
	toEnd(viewport);
	await expect.element(atEnd).toHaveTextContent('at the end');
	expect(root.hasAttribute('data-at-end')).toBe(true);
	expect(onAtEndChange.mock.calls).toEqual([[false], [true]]);
	await rerender({ status: 'Reply finished' });
	expect(onAtEndChange).toHaveBeenCalledTimes(2);
});

test('the jump control shows only while away from the end', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	const name = /Jump to latest/;

	expect(jump.dataset.state).toBe('hidden');
	await expect.poll(() => getComputedStyle(jump).visibility).toBe('hidden');
	expect(page.getByRole('button', { name }).query()).toBe(null);

	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	await expect.element(page.getByRole('button', { name })).toBeVisible();
	toEnd(viewport);
	await expect.element(jump).toHaveAttribute('data-state', 'hidden');
});

test('pressing the jump control during an app smooth scroll lands at the end, re-follows once, and keeps following natively', async () => {
	const { component } = await render(MessageScrollerHarness);
	const { root, viewport, end, jump } = parts();
	viewport.style.scrollBehavior = 'smooth';
	viewport.scrollTo({ top: 0, behavior: 'smooth' });
	await expect
		.poll(() => viewport.scrollTop, { message: 'the smooth scroll runs' })
		.toBeLessThan(maxTop(viewport) - 20);
	expect(viewport.scrollTop, 'the smooth scroll still runs').toBeGreaterThan(0);
	const writes = countScrollWrites();

	jump.click();
	expect(Math.abs(fromEnd(viewport, end)), 'at the end in the same task').toBeLessThan(1);
	expect(document.activeElement).toBe(viewport);
	const distances: number[] = [];
	for (let i = 0; i < 20; i++) {
		component.chunk(' and a longer answer that wraps onto another line of the message');
		await frame();
		distances.push(Math.abs(fromEnd(viewport, end)));
	}
	expect(
		distances.slice(1).filter((d) => d >= 1),
		'frames away from the end from the second frame on'
	).toEqual([]);
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(true);
	await expect.element(jump).toHaveAttribute('data-state', 'hidden');
	const own = writes.filter((write) => write.target === viewport).length;
	expect(own, 'the jump, and at most one write to follow again').toBeGreaterThanOrEqual(1);
	expect(own, 'the jump, and at most one write to follow again').toBeLessThanOrEqual(2);

	// Following stays the browser's: more growth makes no write.
	const settled = writes.length;
	for (let i = 0; i < 20; i++) {
		component.chunk(' and more of the answer');
		await frame();
	}
	expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
	expect(writes.length, 'writes once following again').toBe(settled);
});

test('a scroll right after mount stays where it went, 1px from the end', async () => {
	await render(MessageScrollerHarness);
	const { viewport } = parts();
	viewport.scrollTo({ top: maxTop(viewport) - 1, behavior: 'instant' });
	const writes = countScrollWrites();

	await frames(3);
	expect(writes).toEqual([]);
	expect(viewport.scrollTop).toBe(maxTop(viewport) - 1);
});

for (const key of ['Enter', ' ']) {
	test(`${key === ' ' ? 'Space' : key} on the jump control scrolls to the end and focuses the viewport`, async () => {
		await render(MessageScrollerHarness);
		const { viewport, jump } = parts();
		awayBy(viewport, 300);
		await expect.element(jump).toHaveAttribute('data-state', 'visible');
		jump.focus();

		await userEvent.keyboard(key === ' ' ? ' ' : `{${key}}`);
		await expect.poll(() => Math.abs(fromEnd(viewport, parts().end))).toBeLessThan(1);
		expect(document.activeElement).toBe(viewport);
	});
}

test('Escape on the jump control does nothing', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	jump.focus();

	await userEvent.keyboard('{Escape}');
	await frames(3);
	expect(maxTop(viewport) - viewport.scrollTop).toBeCloseTo(300, 0);
	expect(document.activeElement).toBe(jump);
});

test('when the jump control hides while focused, focus moves to the viewport', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	jump.focus();

	toEnd(viewport);
	await expect.element(jump).toHaveAttribute('data-state', 'hidden');
	await expect.poll(() => document.activeElement).toBe(viewport);
});

test('the jump control is in the tab order after the viewport only while it shows', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	const end = page.getByRole('textbox', { name: 'End' });

	await start().click();
	await userEvent.tab();
	expect(document.activeElement).toBe(viewport);
	await userEvent.tab();
	await expect.element(end).toHaveFocus();

	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	await start().click();
	await userEvent.tab();
	expect(document.activeElement).toBe(viewport);
	await userEvent.tab();
	expect(document.activeElement).toBe(jump);
	await userEvent.tab();
	await expect.element(end).toHaveFocus();
});

test('Tab into a control in an earlier message scrolls it into view, which stops following', async () => {
	await render(MessageScrollerHarness, { controls: true });
	const { root, viewport, jump } = parts();

	await start().click();
	await userEvent.tab();
	expect(document.activeElement).toBe(viewport);
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Details 1' })).toHaveFocus();
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(false);
	expect(fromEnd(viewport, parts().end)).toBeGreaterThan(1);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
});

test('End on the viewport reaches the end, and Home the start', async () => {
	const onReachStart = vi.fn();
	await render(MessageScrollerHarness, { onReachStart });
	const { root, viewport, start: startRegion } = parts();
	viewport.focus();

	await userEvent.keyboard('{Home}');
	await expect
		.poll(() => startRegion.getBoundingClientRect().top - edgesOf(viewport).top)
		.toBeGreaterThanOrEqual(-0.5);
	await expect.poll(() => onReachStart.mock.calls.length).toBe(1);
	expect(root.hasAttribute('data-at-end')).toBe(false);

	await userEvent.keyboard('{End}');
	await expect.poll(() => Math.abs(fromEnd(viewport, parts().end))).toBeLessThan(1);
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(true);
});

test('the jump label is its accessible name, and the icon is hidden', async () => {
	const { rerender } = await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');

	await expect.element(jump).toHaveAccessibleName('Jump to latest');
	expect(jump.textContent?.trim()).toBe('Jump to latest');
	const icons = jump.querySelectorAll('svg');
	expect(icons.length).toBeGreaterThan(0);
	for (const icon of icons) expect(icon.getAttribute('aria-hidden')).toBe('true');

	await rerender({ jumpLabel: '3 new messages' });
	await expect.element(jump).toHaveAccessibleName('3 new messages');
	expect(jump.textContent?.trim()).toBe('3 new messages');
});

test('the jump control takes at least 24 by 24 pixels of presses', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	await expect.poll(() => getComputedStyle(jump).opacity).toBe('1');
	const box = jump.getBoundingClientRect();
	const x = box.left + box.width / 2;
	const y = box.top + box.height / 2;

	for (const [dx, dy] of [
		[-12, 0],
		[11.5, 0],
		[0, -12],
		[0, 11.5]
	]) {
		expect(hits(jump, x + dx, y + dy), `a press ${dx}, ${dy} from the middle`).toBe(true);
	}
});

test('on a coarse pointer the jump control takes 44 by 44 pixels of presses and looks the same', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	await expect.poll(() => getComputedStyle(jump).opacity).toBe('1');
	const fine = jump.getBoundingClientRect();
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);

	const box = jump.getBoundingClientRect();
	expect([box.width, box.height]).toEqual([fine.width, fine.height]);
	const x = box.left + box.width / 2;
	const y = box.top + box.height / 2;
	for (const [dx, dy] of [
		[-22, 0],
		[21.5, 0],
		[0, -22],
		[0, 21.5]
	]) {
		expect(hits(jump, x + dx, y + dy), `a press ${dx}, ${dy} from the middle`).toBe(true);
	}
});

test('hidden, the jump control fades out with the exit easing and lets presses through', async () => {
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();
	const duration = computed('transitionDuration', 'var(--palta-duration-fast)');
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');

	const properties = items(getComputedStyle(jump).transitionProperty);
	expect(properties).toContain('opacity');
	expect(
		properties.filter((name) => !['opacity', 'translate', 'visibility'].includes(name))
	).toEqual([]);
	expect(transitionOf(jump, 'opacity')).toEqual({
		duration,
		easing: computed('transitionTimingFunction', 'var(--palta-ease-enter)')
	});

	toEnd(viewport);
	await expect.element(jump).toHaveAttribute('data-state', 'hidden');
	expect(transitionOf(jump, 'opacity')).toEqual({
		duration,
		easing: computed('transitionTimingFunction', 'var(--palta-ease-exit)')
	});
	await expect.poll(() => getComputedStyle(jump).visibility).toBe('hidden');
	expect(getComputedStyle(jump).opacity).toBe('0');
	const box = jump.getBoundingClientRect();
	expect(hits(jump, box.left + box.width / 2, box.top + box.height / 2)).toBe(false);
});

test('under reduced motion the jump control shows and hides at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(MessageScrollerHarness);
	const { viewport, jump } = parts();

	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	expect(getComputedStyle(jump).opacity).toBe('1');
	expect(items(getComputedStyle(jump).transitionDuration).filter((d) => d !== '0s')).toEqual([]);
	expect(jump.getAnimations().filter((a) => a.playState === 'running')).toEqual([]);
	toEnd(viewport);
	await expect.element(jump).toHaveAttribute('data-state', 'hidden');
	expect(getComputedStyle(jump).visibility).toBe('hidden');
	expect(jump.getAnimations().filter((a) => a.playState === 'running')).toEqual([]);
});

test('a jump control rendered through child takes its props', async () => {
	await render(MessageScrollerHarness, { childJump: true });
	const { viewport } = parts();
	const own = page.getByTestId('own-jump').element() as HTMLButtonElement;

	expect(own.dataset.slot).toBe('message-scroller-jump');
	expect(own.type).toBe('button');
	expect(own.dataset.state).toBe('hidden');
	awayBy(viewport, 300);
	await expect.element(own).toHaveAttribute('data-state', 'visible');
	own.click();
	expect(Math.abs(fromEnd(viewport, parts().end))).toBeLessThan(1);
	expect(document.activeElement).toBe(viewport);
});

test('an empty transcript is no tab stop, keeps the jump control hidden, and takes its first message at the top', async () => {
	const { component } = await render(MessageScrollerHarness, { count: 0 });
	const { root, viewport, start: startRegion, messages, jump } = parts();

	expect(startRegion.textContent).toContain('Start of the session');
	expect(messages.children).toHaveLength(0);
	expect(
		startRegion.getBoundingClientRect().height + messages.getBoundingClientRect().height
	).toBeCloseTo(viewport.clientHeight, 0);
	await expect.poll(() => viewport.tabIndex).toBe(-1);
	expect(root.hasAttribute('data-at-end')).toBe(true);
	expect(jump.dataset.state).toBe('hidden');

	component.append();
	await frame();
	expect(topIn(viewport, message(1))).toBeLessThan(
		edgesOf(viewport).bottom - message(1).getBoundingClientRect().bottom
	);
	expect(jump.dataset.state).toBe('hidden');
});

test('right to left, only the scrollbar side changes, and the jump control stays centered', async () => {
	await render(MessageScrollerHarness, { dir: 'rtl' });
	const { area, viewport, end, bar, jump } = parts();

	expect(Math.abs(fromEnd(viewport, end))).toBeLessThan(1);
	await page.getByTestId('root').hover();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	expect(bar.getBoundingClientRect().left).toBeCloseTo(area.getBoundingClientRect().left, 0);
	awayBy(viewport, 300);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	const box = jump.getBoundingClientRect();
	const frameBox = viewport.getBoundingClientRect();
	expect(box.left + box.width / 2).toBeCloseTo(frameBox.left + frameBox.width / 2, 0);
});

test('with fade, the scrollbar shows the end: the thumb at the bottom and the top edge faded', async () => {
	await render(MessageScrollerHarness, { fade: true });
	const { area, viewport, bar, thumb } = parts();
	const size = getComputedStyle(area).getPropertyValue('--palta-scroll-area-fade').trim();

	await page.getByTestId('root').hover();
	await expect.element(bar).toHaveAttribute('data-state', 'visible');
	const track =
		bar.getBoundingClientRect().bottom - parseFloat(getComputedStyle(bar).paddingBottom);
	await expect
		.poll(() => Math.abs(thumb.getBoundingClientRect().bottom - track))
		.toBeLessThanOrEqual(1);
	expect(area.hasAttribute('data-overflow-y-start')).toBe(true);
	expect(area.hasAttribute('data-overflow-y-end')).toBe(false);
	await expect
		.poll(() => getComputedStyle(viewport).getPropertyValue('--palta-scroll-area-fade-y-start'))
		.toBe(size);
});

test('unmounting removes every listener and observer it added', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
	const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
	const observers = [ResizeObserver, IntersectionObserver, MutationObserver].map((Observer) => ({
		observe: vi.spyOn(Observer.prototype, 'observe'),
		disconnect: vi.spyOn(Observer.prototype, 'disconnect')
	}));
	const { unmount } = await render(MessageScrollerHarness, { older: true });
	awayBy(parts().viewport, 300);
	await expect.element(parts().jump).toHaveAttribute('data-state', 'visible');

	const added = add.mock.calls.map(([type, listener], index) => ({
		target: add.mock.contexts[index],
		type,
		listener
	}));
	await unmount();
	const removed = remove.mock.calls.map(([type, listener], index) => ({
		target: remove.mock.contexts[index],
		type,
		listener
	}));
	const leaked = added.filter(
		(entry) =>
			!removed.some(
				(other) =>
					other.target === entry.target &&
					other.type === entry.type &&
					other.listener === entry.listener
			)
	);
	expect(leaked.map(({ type }) => type)).toEqual([]);
	for (const { observe, disconnect } of observers) {
		expect(new Set(disconnect.mock.contexts)).toEqual(new Set(observe.mock.contexts));
	}
});

/** Waits for ScrollArea's first measurement, which makes an overflowing viewport a tab stop. */
async function measured() {
	const { viewport } = parts();
	const overflows = viewport.scrollHeight > viewport.clientHeight;
	await expect.poll(() => viewport.tabIndex).toBe(overflows ? 0 : -1);
}

test('has no axe violations at the end, away, empty, and with a start control', async () => {
	await expectNoAxe(MessageScrollerHarness, [{}, { count: 0 }, { older: true, controls: true }], {
		prepare: measured
	});
	await expectNoAxe(MessageScrollerHarness, [{}], {
		prepare: async () => {
			await measured();
			awayBy(parts().viewport, 300);
			await expect.element(parts().jump).toHaveAttribute('data-state', 'visible');
			await wait(300);
		}
	});
});

test('announce() puts the same text in the status region again, as a new text node', async () => {
	const { component } = await render(MessageScrollerHarness);
	const { status } = parts();
	const replaced: Node[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records) replaced.push(...record.addedNodes);
	});
	observer.observe(status, { childList: true, subtree: true });
	onTestFinished(() => observer.disconnect());

	component.announce("Couldn't load older messages");
	await expect.element(status).toHaveTextContent("Couldn't load older messages");
	await frames(2);
	const once = replaced.length;
	expect(once, 'nodes added for the first announcement').toBeGreaterThan(0);
	component.announce("Couldn't load older messages");
	await expect
		.poll(() => replaced.length, { message: 'nodes added for the same text again' })
		.toBeGreaterThan(once);
	expect(status.textContent).toBe("Couldn't load older messages");
});

test('scrollToEnd() puts the view at the end at once and follows, without moving focus', async () => {
	const { component } = await render(MessageScrollerHarness);
	const { root, viewport, end } = parts();
	awayBy(viewport, 300);
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(false);
	const field = start().element() as HTMLElement;
	field.focus();

	component.scrollToEnd();
	expect(Math.abs(fromEnd(viewport, end)), 'at the end in the same task').toBeLessThan(1);
	expect(document.activeElement, 'focus stays').toBe(field);
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(true);
	for (let i = 0; i < 5; i++) {
		component.grow(40, 40);
		await frames(2);
		expect(Math.abs(fromEnd(viewport, end)), `growth ${i + 1}`).toBeLessThan(1);
	}
});

test('a new transcript key mounts a fresh Root at the end', async () => {
	const { rerender } = await render(MessageScrollerHarness, { transcript: 'a' });
	const before = parts();
	awayBy(before.viewport, 300);
	await expect.poll(() => before.root.hasAttribute('data-at-end')).toBe(false);

	await rerender({ transcript: 'b' });
	const after = parts();
	expect(after.root, 'a new element').not.toBe(before.root);
	expect(Math.abs(fromEnd(after.viewport, after.end)), 'at the end').toBeLessThan(1);
	await expect.poll(() => after.root.hasAttribute('data-at-end')).toBe(true);
	expect(after.jump.dataset.state).toBe('hidden');
});

/**
 * From now on until the test ends, every IntersectionObserver callback gets a stale entry for the
 * same target first in its batch, with the opposite intersection, as a busy main thread can
 * deliver. Only the last entry of a batch is current.
 */
function staleEntriesFirst() {
	const Intersection = IntersectionObserver;
	class Batched extends Intersection {
		constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
			super((entries, observer) => {
				const last = entries[entries.length - 1];
				const stale = {
					target: last.target,
					time: last.time - 1,
					isIntersecting: !last.isIntersecting,
					intersectionRatio: last.intersectionRatio === 1 ? 0 : 1,
					boundingClientRect: last.boundingClientRect,
					intersectionRect: last.intersectionRect,
					rootBounds: last.rootBounds
				} as IntersectionObserverEntry;
				callback([stale, ...entries], observer);
			}, options);
		}
	}
	globalThis.IntersectionObserver = Batched;
	onTestFinished(() => {
		globalThis.IntersectionObserver = Intersection;
	});
}

test('intersection callbacks go by the last entry of their batch', async () => {
	staleEntriesFirst();
	const onReachStart = vi.fn();
	await render(MessageScrollerHarness, { onReachStart });
	const { root, viewport, jump } = parts();
	await frames(3);
	expect(root.hasAttribute('data-at-end'), 'at the end at mount').toBe(true);

	awayBy(viewport, 300);
	await expect.poll(() => root.hasAttribute('data-at-end'), { message: 'away' }).toBe(false);
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	toEnd(viewport);
	await expect
		.poll(() => root.hasAttribute('data-at-end'), { message: 'at the end again' })
		.toBe(true);
	viewport.scrollTop = viewport.clientHeight / 2;
	await expect
		.poll(() => onReachStart.mock.calls.length, { message: 'the start came near' })
		.toBe(1);
});

for (const mode of modes) {
	for (const offset of [0, 1, 2, 3]) {
		test(`${mode.name}, ${offset}px from the end is ${offset <= 1 ? 'at the end and follows' : 'away and holds'}`, async () => {
			if (!mode.native) withoutScrollAnchoring();
			const { component } = await render(MessageScrollerHarness);
			const { root, viewport, end, jump } = parts();
			awayBy(viewport, 300);
			await frames(3);
			awayBy(viewport, offset);
			await frames(3);
			// The engine may keep a fraction of a pixel; the rule applies to the offset it kept.
			const kept = maxTop(viewport) - viewport.scrollTop;
			expect(Math.abs(kept - offset), 'the offset the engine kept').toBeLessThan(0.5);
			const follows = kept <= 1;

			await expect
				.poll(() => root.hasAttribute('data-at-end'), { message: 'data-at-end' })
				.toBe(follows);
			await expect.element(jump).toHaveAttribute('data-state', follows ? 'hidden' : 'visible');
			component.grow(40, 100);
			await frames(3);
			if (follows) {
				expect(fromEnd(viewport, end), 'the growth followed').toBeLessThanOrEqual(kept + 0.5);
			} else {
				expect(
					Math.abs(fromEnd(viewport, end) - (kept + 100)),
					'the growth stays below'
				).toBeLessThanOrEqual(1);
			}
		});
	}

	test(`${mode.name}, with units wrapped in a column, growth above and prepends move nothing in view`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, { wrapped: true });
		await readFrom(20);
		const { viewport } = parts();
		expect(message(20).parentElement?.tagName, 'a unit inside an article').toBe('ARTICLE');

		component.grow(5, 300);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20))), 'growth above').toBeLessThanOrEqual(1);
		component.prepend(10);
		await frames(3);
		expect(Math.abs(topIn(viewport, message(20))), 'a prepend while away').toBeLessThanOrEqual(1);

		viewport.scrollTop = 0;
		await frames(2);
		const first = topIn(viewport, message(-9));
		component.prepend(10);
		await frames(3);
		expect(
			Math.abs(topIn(viewport, message(-9)) - first),
			'a prepend at the top'
		).toBeLessThanOrEqual(1);
	});
}

/** Whether the vertical scrollbar shows: not hidden, and not fully transparent. */
const barShown = (bar: HTMLElement) => {
	const style = getComputedStyle(bar);
	return style.visibility !== 'hidden' && parseFloat(style.opacity) > 0;
};

test("ScrollArea's root has data-following while at the end, and not away", async () => {
	await render(MessageScrollerHarness);
	const { area, viewport } = parts();
	await expect.poll(() => area.hasAttribute('data-following')).toBe(true);
	awayBy(viewport, 300);
	await expect.poll(() => area.hasAttribute('data-following')).toBe(false);
	toEnd(viewport);
	await expect.poll(() => area.hasAttribute('data-following')).toBe(true);
});

for (const reveal of [true, false]) {
	test(`with revealScrollbar ${reveal ? 'on' : 'off'}, the content ${reveal ? 'keeps a gutter for the zone' : 'has no gutter'}, and while following a pointer over the content leaves the bar hidden`, async () => {
		await render(MessageScrollerHarness, reveal ? {} : { revealScrollbar: false });
		const { area, viewport, bar } = parts();
		const content = viewport.querySelector<HTMLElement>('[data-slot="scroll-area-content"]');
		if (!content) throw new Error('no content wrapper');
		const gutter = parseFloat(getComputedStyle(content).paddingInlineEnd);
		const zone = parseFloat(getComputedStyle(area).getPropertyValue('--palta-scroll-area-reveal'));
		if (reveal) {
			expect(zone, 'the zone width').toBeGreaterThan(0);
			expect(gutter, 'the gutter').toBeCloseTo(zone, 0);
		} else {
			expect(gutter, 'no gutter').toBe(0);
		}

		await expect.poll(() => area.hasAttribute('data-following')).toBe(true);
		await commands.mouse({
			to: { selector: '[data-testid="root"] [data-slot="scroll-area-viewport"]', x: 0.3, y: 0.5 }
		});
		await wait(200);
		expect(barShown(bar), 'over the content').toBe(false);
	});
}
