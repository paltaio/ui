import { tick } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { commands } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, wait } from '../shared.test.utils.js';
import { watchScrollWork } from '../scroll-work.test.utils.js';
import MessageScrollerHarness from './MessageScrollerHarness.test.svelte';
import { checkGlide, glideMs, type Activation } from './glide.test.utils.js';
import {
	awayBy,
	fromEnd,
	modes,
	parts,
	topIn,
	withoutScrollAnchoring
} from './message-scroller.test.utils.js';

interface Sample {
	frame: number;
	/** The frame's time, from its animation-frame callbacks. */
	time: number;
	top: number;
	height: number;
	client: number;
	fromEnd: number;
	gliding: boolean;
	watched: number;
}

/**
 * Samples the transcript once per frame, after the frame's layout and resize observers: in a
 * `ResizeObserver` on the content column created after the component's, in an animation-frame
 * callback queued from a `scroll` listener added after the component's (so it runs after the
 * component's own frame callback), and otherwise in an animation-frame callback when the content
 * has not changed since the last sample. The last sample of a frame counts. With `frame` the
 * stream's chunk lands in the frame callback, after the sample; with `tenth` a timer adds ten
 * chunks a second. It stops when the test ends; `stream(false)` stops the stream alone.
 */
function sampler(chunk: () => void, rate: 'frame' | 'tenth') {
	const { root, viewport, end } = parts();
	const column = end.parentElement;
	if (!column) throw new Error('no content column');
	const samples = new Map<number, Sample>();
	let count = 0;
	let height = viewport.scrollHeight;
	let running = true;
	let streaming = true;
	let watched: HTMLElement | null = null;
	let time = 0;
	const take = () => {
		height = viewport.scrollHeight;
		samples.set(count, {
			frame: count,
			time,
			top: viewport.scrollTop,
			height,
			client: viewport.clientHeight,
			fromEnd: fromEnd(viewport, end),
			gliding: root.hasAttribute('data-gliding'),
			watched: watched ? topIn(viewport, watched) : NaN
		});
	};
	const observer = new ResizeObserver(take);
	observer.observe(column);
	let queued = false;
	const scrolled = () => {
		if (queued || !running) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			take();
		});
	};
	viewport.addEventListener('scroll', scrolled, { passive: true });
	const step = (now: number) => {
		if (!running) return;
		count++;
		time = now;
		if (viewport.scrollHeight === height) take();
		if (streaming && rate === 'frame') chunk();
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
	const timer =
		rate === 'tenth'
			? setInterval(() => {
					if (streaming) chunk();
				}, 100)
			: undefined;
	const stop = () => {
		running = false;
		observer.disconnect();
		viewport.removeEventListener('scroll', scrolled);
		clearInterval(timer);
	};
	onTestFinished(stop);
	return {
		get frame() {
			return count;
		},
		stream(on: boolean) {
			streaming = on;
		},
		watch(node: HTMLElement) {
			watched = node;
		},
		/** The view now, for the activation. */
		now() {
			return {
				top: viewport.scrollTop,
				height: viewport.scrollHeight,
				client: viewport.clientHeight
			};
		},
		/** The samples from frame `from` on, one per frame. */
		since(from: number) {
			return [...samples.values()].filter((s) => s.frame >= from);
		}
	};
}

/** Waits until the sampler has counted `n` more frames. */
async function framesOf(s: { frame: number }, n: number) {
	const until = s.frame + n;
	while (s.frame < until) await frame();
}

interface Write {
	top: number;
	before: number;
}

/** From now on until the test ends, notes every `scrollTo` on the viewport with its target. */
function watchWrites(viewport: HTMLElement) {
	const writes: Write[] = [];
	const original = Element.prototype.scrollTo;
	Element.prototype.scrollTo = function (this: Element, ...args: unknown[]) {
		if (this === viewport) {
			const [first, second] = args;
			const top =
				typeof first === 'object' && first !== null
					? ((first as ScrollToOptions).top ?? this.scrollTop)
					: Number(second);
			writes.push({ top, before: this.scrollTop });
		}
		return (original as (...a: unknown[]) => void).apply(this, args);
	} as typeof Element.prototype.scrollTo;
	onTestFinished(() => {
		Element.prototype.scrollTo = original;
	});
	return writes;
}

/** Counts, from now on, the times `data-gliding` turns on at the element. */
function countGlides(root: HTMLElement) {
	const seen = { on: 0 };
	const observer = new MutationObserver(() => {
		if (root.hasAttribute('data-gliding')) seen.on++;
	});
	observer.observe(root, { attributes: true, attributeFilter: ['data-gliding'] });
	onTestFinished(() => observer.disconnect());
	return seen;
}

/**
 * Presses the jump control and returns the view at the press, the press's `timeStamp` and the
 * sampler's frame count.
 */
function press(
	jump: HTMLElement,
	s: { frame: number; now(): { top: number; height: number; client: number } }
) {
	let time = NaN;
	const note = (event: Event) => (time = event.timeStamp);
	jump.addEventListener('click', note, { capture: true });
	const view = s.now();
	jump.click();
	jump.removeEventListener('click', note, { capture: true });
	return { ...view, time, frame: s.frame } satisfies Activation;
}

/**
 * Fails unless the glide from the press matches its timing and motion (`checkGlide`), with
 * `data-gliding` on until it lands. Returns the landing frame.
 */
function expectGlide(samples: Sample[], activation: Activation) {
	const { problems, landing } = checkGlide(samples, activation);
	expect(problems, 'the glide').toEqual([]);
	if (!landing) throw new Error('the glide never landed');
	return landing.frame;
}

/** The harness at 200 messages, with a smooth jump. */
const smooth = { count: 200, behavior: 'smooth' } as const;

for (const mode of modes) {
	for (const rate of ['frame', 'tenth'] as const) {
		test(`${mode.name}, at ${rate === 'frame' ? 'one chunk per frame' : 'ten chunks a second'}, a smooth jump from the top snaps to the glide distance, eases to the end 400ms after the press, and the end then holds`, async () => {
			if (!mode.native) withoutScrollAnchoring();
			const { component } = await render(MessageScrollerHarness, smooth);
			const { root, viewport, jump } = parts();
			viewport.scrollTop = 0;
			await expect.element(jump).toHaveAttribute('data-state', 'visible');
			const s = sampler(() => component.chunk(), rate);
			await framesOf(s, 3);
			const distance = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
			expect(distance, 'farther than the glide').toBeGreaterThan(
				Math.min(3 * viewport.clientHeight, 1800)
			);

			const activation = press(jump, s);
			expect(document.activeElement, 'focus at the activation').toBe(viewport);
			await tick();
			expect(root.hasAttribute('data-gliding'), 'data-gliding at the activation').toBe(true);
			await framesOf(s, 50);
			const samples = s.since(0);
			const landing = expectGlide(samples, activation);
			const after = samples.filter((x) => x.frame > landing);
			expect(after.length).toBeGreaterThan(20);
			expect(
				after.filter((x) => Math.abs(x.fromEnd) >= 1).map((x) => x.frame),
				'frames away from the end after landing'
			).toEqual([]);
		});
	}

	test(`${mode.name}, a smooth jump whose stream stops 10 frames in still lands 400ms after the press`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, smooth);
		const { viewport, jump } = parts();
		viewport.scrollTop = 0;
		await expect.element(jump).toHaveAttribute('data-state', 'visible');
		const s = sampler(() => component.chunk(), 'frame');
		await framesOf(s, 3);

		const activation = press(jump, s);
		await framesOf(s, 10);
		s.stream(false);
		await framesOf(s, 40);
		expectGlide(s.since(0), activation);
	});

	test(`${mode.name}, a smooth jump from 200px above the end glides there, landing by the first frame at or after 400ms`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, smooth);
		const { viewport, jump } = parts();
		awayBy(viewport, 200);
		await expect.element(jump).toHaveAttribute('data-state', 'visible');
		const s = sampler(() => component.chunk(), 'frame');
		await framesOf(s, 3);

		const activation = press(jump, s);
		await framesOf(s, 40);
		expectGlide(s.since(0), activation);
	});

	test(`${mode.name}, content above the view that shrinks during a smooth jump leaves it gliding, and it lands at the end`, async () => {
		if (!mode.native) withoutScrollAnchoring();
		const { component } = await render(MessageScrollerHarness, smooth);
		const { root, viewport, jump } = parts();
		component.grow(150, 600);
		await frame();
		viewport.scrollTop = 0;
		await expect.element(jump).toHaveAttribute('data-state', 'visible');
		const s = sampler(() => component.chunk(), 'frame');
		await framesOf(s, 3);

		const activation = press(jump, s);
		await framesOf(s, 4);
		expect(root.hasAttribute('data-gliding'), 'gliding before the shrink').toBe(true);
		component.shrink(150);
		await framesOf(s, 40);
		const samples = s.since(0).filter((x) => x.time > activation.time);
		const landing = samples.find((x) => Math.abs(x.fromEnd) < 1 && !x.gliding);
		if (!landing) throw new Error('the glide never landed');
		expect(
			samples.filter((x) => x.frame < landing.frame && !x.gliding).map((x) => x.frame),
			'frames without data-gliding before the landing'
		).toEqual([]);
		expect(landing.time - activation.time, 'landed by the end of the glide').toBeLessThanOrEqual(
			glideMs + 50
		);
		expect(
			samples
				.filter((x) => x.frame > landing.frame && Math.abs(x.fromEnd) >= 1)
				.map((x) => x.frame),
			'frames away from the end after landing'
		).toEqual([]);
	});

	for (const direction of ['up', 'down'] as const) {
		test(`${mode.name}, a scroll ${direction === 'up' ? 'away from' : 'toward'} the end 4 frames into a smooth jump ${direction === 'up' ? 'stops it, and nothing pulls the reader back' : 'leaves it gliding to the end'}`, async () => {
			if (!mode.native) withoutScrollAnchoring();
			const { component } = await render(MessageScrollerHarness, smooth);
			const { root, viewport, jump } = parts();
			viewport.scrollTop = 0;
			await expect.element(jump).toHaveAttribute('data-state', 'visible');
			const s = sampler(() => component.chunk(), 'frame');
			await framesOf(s, 3);
			const writes = watchWrites(viewport);

			const activation = press(jump, s);
			await framesOf(s, 4);
			expect(root.hasAttribute('data-gliding'), 'still gliding at the input').toBe(true);
			const moved = s.frame;
			viewport.scrollTop += direction === 'up' ? -300 : 100;
			const written = writes.length;

			if (direction === 'down') {
				await framesOf(s, 40);
				const samples = s.since(0).filter((x) => x.time > activation.time);
				const landing = samples.find((x) => Math.abs(x.fromEnd) < 1 && !x.gliding);
				if (!landing) throw new Error('the glide never landed');
				const due = samples.find((x) => x.time - activation.time >= glideMs);
				expect(landing.time, 'landed by the first frame at or after 400ms').toBeLessThanOrEqual(
					due?.time ?? Infinity
				);
				expect(
					samples.filter((x) => x.frame < landing.frame && !x.gliding).map((x) => x.frame),
					'frames without data-gliding before the landing'
				).toEqual([]);
				return;
			}
			await framesOf(s, 3);
			const after = s.since(moved + 1);
			expect(
				after.slice(0, 2).some((x) => !x.gliding),
				'data-gliding off within 2 frames of the movement'
			).toBe(true);
			const id = [...viewport.querySelectorAll<HTMLElement>('[data-message]')].find(
				(node) => topIn(viewport, node) >= -0.5
			);
			if (!id) throw new Error('no message in view');
			s.watch(id);
			const from = s.frame + 1;
			await framesOf(s, 61);
			const watched = s.since(from).map((x) => x.watched);
			expect(
				Math.max(...watched) - Math.min(...watched),
				'the message in view moves'
			).toBeLessThanOrEqual(1);
			expect(s.since(from).filter((x) => x.gliding || Math.abs(x.fromEnd) < 1)).toEqual([]);
			expect(
				writes.slice(written).filter((w) => w.top >= 1e8 || w.top > w.before + 48),
				'writes toward the end after the stop'
			).toEqual([]);
		});
	}
}

test('under reduced motion a smooth jump is instant: at the end in the same task, with no glide', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(MessageScrollerHarness, smooth);
	const { root, viewport, end, jump } = parts();
	viewport.scrollTop = 0;
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	const glides = countGlides(root);

	jump.click();
	expect(Math.abs(fromEnd(viewport, end)), 'at the end in the same task').toBeLessThan(1);
	expect(document.activeElement).toBe(viewport);
	await frame();
	expect(Math.abs(fromEnd(viewport, end)), 'at the end in the first frame').toBeLessThan(1);
	await wait(200);
	expect(glides.on, 'glides').toBe(0);
});

test('while a smooth jump glides, the transcript queues one frame callback per frame, from the scroll event, and nothing else', async () => {
	const work = watchScrollWork();
	await render(MessageScrollerHarness, smooth);
	const { root, viewport, end, jump } = parts();
	viewport.scrollTop = 0;
	await expect.element(jump).toHaveAttribute('data-state', 'visible');
	await wait(100);
	const glides = countGlides(root);
	const from = work.queued.length;
	const listenedFrom = work.listeners.length;

	jump.click();
	const until = performance.now() + 2000;
	while (performance.now() < until) {
		if (Math.abs(fromEnd(viewport, end)) < 1 && !root.hasAttribute('data-gliding')) break;
		await wait(16);
	}
	expect(glides.on, 'it glided').toBeGreaterThan(0);
	expect(Math.abs(fromEnd(viewport, end)), 'it landed').toBeLessThan(1);
	const queued = work.queued.slice(from).filter((q) => q.source === 'message-scroller');
	expect(
		queued.filter((q) => !q.inScroll).length,
		'frame callbacks queued outside a scroll event'
	).toBe(0);
	const perFrame = new Map<number, number>();
	for (const q of queued) perFrame.set(q.frame, (perFrame.get(q.frame) ?? 0) + 1);
	expect(
		[...perFrame.entries()].filter(([, n]) => n > 1),
		'frames with more than one frame callback'
	).toEqual([]);
	const scrolled = new Set(
		work.listeners
			.slice(listenedFrom)
			.filter((call) => call.source === 'message-scroller')
			.map((call) => call.frame)
	);
	expect(
		[...scrolled].filter((f) => perFrame.get(f) !== 1),
		'frames with a scroll event and no frame callback'
	).toEqual([]);
	expect(queued.length, 'one frame callback per step').toBeGreaterThan(10);
});
