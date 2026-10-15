import { afterEach, expect, onTestFinished, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { frame, frames, hoverStart } from '../shared.test.utils.js';
import { readsBeyond, watchScrollWork } from '../scroll-work.test.utils.js';
import MessageScrollerHarness from './MessageScrollerHarness.test.svelte';
import {
	countScrollWrites,
	fromEnd,
	message,
	parts,
	topIn,
	withoutScrollAnchoring
} from './message-scroller.test.utils.js';

afterEach(hoverStart);

interface Watched {
	kind: 'resize' | 'intersection' | 'mutation';
	/** Every node it was asked to observe. */
	targets: Node[];
	/** The nodes a ResizeObserver observes now. */
	observed: Set<Node>;
	calls: number;
}

/**
 * From now on until the test ends, notes every ResizeObserver, IntersectionObserver and
 * MutationObserver created, what each observes, and how often its callback runs.
 */
function watchObservers() {
	const list: Watched[] = [];
	const entries = new WeakMap<object, Watched>();
	const created = (kind: Watched['kind']) => {
		const entry: Watched = { kind, targets: [], observed: new Set(), calls: 0 };
		list.push(entry);
		return entry;
	};
	const Resize = ResizeObserver;
	const Intersection = IntersectionObserver;
	const Mutation = MutationObserver;

	class CountedResize extends Resize {
		constructor(callback: ResizeObserverCallback) {
			const entry = created('resize');
			super((records, observer) => {
				entry.calls++;
				callback(records, observer);
			});
			entries.set(this, entry);
		}
		override observe(target: Element, options?: ResizeObserverOptions) {
			entries.get(this)?.targets.push(target);
			entries.get(this)?.observed.add(target);
			super.observe(target, options);
		}
		override unobserve(target: Element) {
			entries.get(this)?.observed.delete(target);
			super.unobserve(target);
		}
	}

	class CountedIntersection extends Intersection {
		constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
			const entry = created('intersection');
			super((records, observer) => {
				entry.calls++;
				callback(records, observer);
			}, options);
			entries.set(this, entry);
		}
		override observe(target: Element) {
			entries.get(this)?.targets.push(target);
			super.observe(target);
		}
	}

	class CountedMutation extends Mutation {
		constructor(callback: MutationCallback) {
			const entry = created('mutation');
			super((records, observer) => {
				entry.calls++;
				callback(records, observer);
			});
			entries.set(this, entry);
		}
		override observe(target: Node, options?: MutationObserverInit) {
			entries.get(this)?.targets.push(target);
			super.observe(target, options);
		}
	}

	globalThis.ResizeObserver = CountedResize;
	globalThis.IntersectionObserver = CountedIntersection;
	globalThis.MutationObserver = CountedMutation;
	onTestFinished(() => {
		globalThis.ResizeObserver = Resize;
		globalThis.IntersectionObserver = Intersection;
		globalThis.MutationObserver = Mutation;
	});
	return list;
}

/**
 * The observers of the transcript that are not ScrollArea's: every observer of a node inside the
 * root, except the one that observes the scrollbars.
 */
function ownObservers(list: Watched[], root: HTMLElement) {
	const scrollbar = '[data-slot="scroll-area-scrollbar"]';
	return list.filter(
		(entry) =>
			entry.targets.some((node) => root.contains(node)) &&
			!entry.targets.some((node) => node instanceof Element && node.matches(scrollbar))
	);
}

test(
	'with scroll anchoring, 600 streamed chunks at the end read nothing in scroll events, read only the offset once a frame, and run no observer callback or scroll write',
	{ timeout: 120_000 },
	async () => {
		expect(CSS.supports('overflow-anchor', 'auto')).toBe(true);
		const observers = watchObservers();
		const work = watchScrollWork();
		const { component } = await render(MessageScrollerHarness);
		const { root, viewport, end, jump } = parts();
		const column = end.parentElement;
		if (!column) throw new Error('no content column');
		for (let i = 0; i < 5; i++) await frame();

		expect(work.added.includes('message-scroller'), "the transcript's scroll listener").toBe(true);
		const own = ownObservers(observers, root);
		const before = new Map(own.map((entry) => [entry, entry.calls]));
		const from = { listeners: work.listeners.length, callbacks: work.callbacks.length };
		const queuedFrom = work.queued.length;
		const writes = countScrollWrites();
		const distances: number[] = [];
		const states = new Set<string | undefined>();
		const height = message(40).getBoundingClientRect().height;
		for (let i = 0; i < 600; i++) {
			component.chunk();
			await frame();
			distances.push(Math.abs(fromEnd(viewport, end)));
			states.add(jump.dataset.state);
		}

		expect(message(40).getBoundingClientRect().height, 'the message grew').toBeGreaterThan(
			height + 200
		);
		const after = ownObservers(observers, root);
		expect(
			after.map((entry) => ({ kind: entry.kind, calls: entry.calls - (before.get(entry) ?? 0) })),
			"callbacks of the transcript's observers while it streams"
		).toEqual(after.map(({ kind }) => ({ kind, calls: 0 })));
		const resize = after.filter((entry) => entry.kind === 'resize');
		expect(
			resize.map((entry) => entry.observed.has(viewport)),
			'its ResizeObserver observes the viewport'
		).toEqual(resize.map(() => true));
		expect(
			resize.some((entry) => entry.observed.has(column)),
			'the content column, observed only at offset 0'
		).toBe(false);

		const listened = work.listeners.slice(from.listeners);
		const mine = listened.filter((call) => call.source === 'message-scroller');
		expect(mine.length, 'scroll events from the anchoring adjustments').toBeGreaterThan(0);
		expect(
			listened
				.filter((call) => call.boxes > 0 || readsBeyond(call, []).length > 0 || call.styles > 0)
				.map((call) => ({
					source: call.source,
					boxes: call.boxes,
					reads: call.reads,
					styles: call.styles
				})),
			'scroll listener calls that read layout or write styles'
		).toEqual([]);

		const queued = work.queued.slice(queuedFrom).filter((q) => q.source === 'message-scroller');
		expect(
			queued.filter((q) => !q.inScroll).length,
			'frame callbacks queued outside a scroll event'
		).toBe(0);
		const perFrame = new Map<number, number>();
		for (const q of queued) perFrame.set(q.frame, (perFrame.get(q.frame) ?? 0) + 1);
		const scrolled = new Set(mine.map((call) => call.frame));
		expect(
			[...scrolled].filter((f) => perFrame.get(f) !== 1),
			'frames with a scroll event and not exactly one frame callback'
		).toEqual([]);
		const callbacks = work.callbacks
			.slice(from.callbacks)
			.filter((call) => call.source === 'message-scroller');
		expect(
			callbacks
				.filter(
					(call) => call.boxes > 0 || readsBeyond(call, ['scrollTop']).length > 0 || call.styles > 0
				)
				.map((call) => ({ boxes: call.boxes, reads: call.reads, styles: call.styles })),
			'frame callbacks that read more than the offset once'
		).toEqual([]);

		expect(
			distances.filter((d) => d >= 1),
			'frames away from the end'
		).toEqual([]);
		expect([...states]).toEqual(['hidden']);
		expect(writes).toEqual([]);
	}
);

for (const native of [true, false]) {
	test(`${native ? 'with' : 'without'} scroll anchoring, prepending 200 messages at the very top moves the first message in no frame`, async () => {
		if (!native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, { count: 1200 });
		const { viewport } = parts();
		viewport.scrollTop = 0;
		for (let i = 0; i < 3; i++) await frame();
		const before = topIn(viewport, message(1));

		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => {
				component.prepend(200);
				resolve();
			})
		);
		const moves: number[] = [];
		for (let i = 0; i < 10; i++) {
			await frame();
			moves.push(topIn(viewport, message(1)) - before);
		}

		expect(parts().messages.querySelectorAll('[data-message]')).toHaveLength(1400);
		expect(moves.filter((move) => Math.abs(move) > 1)).toEqual([]);
	});

	test(`${native ? 'with' : 'without'} scroll anchoring, prepending 200 messages moves the message being read in no frame`, async () => {
		if (!native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, { count: 1200 });
		message(1000).scrollIntoView({ block: 'start' });
		for (let i = 0; i < 3; i++) await frame();
		const { viewport } = parts();
		const before = topIn(viewport, message(1000));

		// The update lands in an animation frame, so each later frame is read before the next update,
		// after that frame's layout and resize observers.
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => {
				component.prepend(200);
				resolve();
			})
		);
		const moves: number[] = [];
		for (let i = 0; i < 10; i++) {
			await frame();
			moves.push(topIn(viewport, message(1000)) - before);
		}

		expect(parts().messages.querySelectorAll('[data-message]')).toHaveLength(1400);
		expect(moves.filter((move) => Math.abs(move) > 1)).toEqual([]);
	});
}

test('at the end, a scroll up in the frame that anchoring follows growth is the reader leaving, and nothing pulls the view back', async () => {
	expect(CSS.supports('overflow-anchor', 'auto')).toBe(true);
	const { component } = await render(MessageScrollerHarness);
	const { root, viewport, end } = parts();
	await frames(3);
	await expect.poll(() => root.hasAttribute('data-at-end')).toBe(true);
	const writes = countScrollWrites();

	// Anchoring follows the growth in this frame's layout, then the reader scrolls up in a task
	// before the next frame: one scroll event carries both, at an offset past the last one.
	await new Promise<void>((resolve) =>
		requestAnimationFrame(() => {
			component.grow(40, 26);
			setTimeout(() => {
				viewport.scrollTop -= 11;
				resolve();
			});
		})
	);
	const after: number[] = [];
	for (let i = 0; i < 6; i++) {
		await frame();
		after.push(fromEnd(viewport, end));
	}
	expect(writes.length, "writes: the reader's only").toBe(1);
	expect(
		after.filter((distance) => Math.abs(distance - after[0]) > 1),
		'frames that moved the view'
	).toEqual([]);
	expect(after[0], 'off the end').toBeGreaterThanOrEqual(10);
	expect(root.hasAttribute('data-at-end')).toBe(false);
});
