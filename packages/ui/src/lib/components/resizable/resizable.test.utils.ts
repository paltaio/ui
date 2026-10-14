import { tick, type ComponentProps } from 'svelte';
import { expect, onTestFinished } from 'vitest';
import { commands, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import type { ResizableState } from './types.js';

export const handle = () => page.getByRole('separator', { name: 'Resize panel' });
export const inner = () => page.getByRole('separator', { name: 'Resize terminal' });
export const panel = () => page.getByTestId('panel');
export const fill = () => page.getByTestId('fill');
export const group = () => page.getByTestId('group');
export const state = () => page.getByTestId('state');
export const sheet = () => page.getByRole('dialog', { name: 'Details' });

export const box = (element: Element) => element.getBoundingClientRect();
export const width = (element: Element) => box(element).width;
export const height = (element: Element) => box(element).height;

/** Focuses the outer handle, as Tab would. */
export function focusHandle() {
	(handle().element() as HTMLElement).focus();
}

/**
 * Moves the mouse to a point of an element, `x` and `y` pixels from its top left corner, and
 * presses or releases the button there.
 */
export async function mouse(element: Element, x: number, y: number, button?: 'down' | 'up') {
	const { width, height } = box(element);
	await commands.mouse({
		to: { selector: page.elementLocator(element).selector, x: x / width, y: y / height },
		button
	});
}

/**
 * Presses the mouse on a handle's line, `offset` pixels past it toward the right or the bottom.
 * Points a quarter pixel into the line keep every engine's rounding of the pointer the same.
 */
export async function press(separator: Element, offset = 0) {
	onTestFinished(() => commands.mouse({ button: 'up' }));
	const { width, height } = box(separator);
	const vertical = separator.getAttribute('aria-orientation') === 'horizontal';
	if (vertical) await mouse(separator, width / 2, 0.25 + offset, 'down');
	else await mouse(separator, 0.25 + offset, height / 2, 'down');
}

/**
 * Waits until `read` is within a pixel of `expected`. Engines round the position of a pointer that
 * follows a scaled frame each their own way.
 */
export async function near(read: () => number, expected: number) {
	await expect.poll(() => Math.abs(read() - expected)).toBeLessThanOrEqual(1);
}

/** The color of a handle's line. */
export const line = (separator: Element) => getComputedStyle(separator).backgroundColor;

/** The layer a drag puts over the viewport. */
export const overlay = () => document.querySelector<HTMLElement>('[data-slot="resizable-overlay"]');
export function userSelect(element: Element) {
	const style = getComputedStyle(element);
	return style.userSelect || style.webkitUserSelect;
}

/** Moves the pressed mouse to `x` pixels from the left edge of the outer group. */
export async function dragTo(x: number) {
	await mouse(group().element(), x, 150);
}

/** The pixels shown per frame, and whether the panel showed collapsed. */
export interface Frame {
	/** The panel's length along its group, and the length its style asks for. */
	width: number;
	asked: number;
	collapsed: boolean;
	/** The client coordinate of the middle of the line, and of the pointer. */
	line: number;
	pointer: number;
	/** When the frame was recorded, and the color of the line. */
	time: number;
	color: string;
}

/**
 * The pixels a panel's inline flex basis asks for, in pixels or in percent of its group. A panel
 * that fills asks for nothing, and gives its length.
 */
function asked(panelNode: HTMLElement, vertical: boolean) {
	const basis = panelNode.style.flex.split(' ')[2] ?? '';
	const group = panelNode.parentElement;
	if (basis.endsWith('px')) return parseFloat(basis);
	if (basis.endsWith('%') && group) {
		return (parseFloat(basis) * (vertical ? group.clientHeight : group.clientWidth)) / 100;
	}
	return vertical ? height(panelNode) : width(panelNode);
}

/**
 * Drags a handle with pointer events sent straight to it, one each frame, and records every frame.
 * Positions are the pixels the pointer asks the panel for.
 */
export function recorder(
	node: Element = handle().element(),
	panelNode = panel().element() as HTMLElement
) {
	const vertical = node.getAttribute('aria-orientation') === 'horizontal';
	const along = (element: Element) => (vertical ? height(element) : width(element));
	const lineStart = () => (vertical ? box(node).top : box(node).left);
	const after = vertical
		? box(panelNode).top >= box(node).bottom
		: box(panelNode).left >= box(node).right;
	const sign = after ? -1 : 1;
	const start = lineStart() + 0.5;
	const across = vertical ? box(node).left + 100 : box(node).top + 150;
	const from = along(panelNode);
	const frames: Frame[] = [];
	let pointer = start;
	const send = (type: string, button = 0) =>
		node.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				pointerId: 1,
				pointerType: 'mouse',
				isPrimary: true,
				button,
				buttons: type === 'pointerup' ? 0 : 1,
				clientX: vertical ? across : pointer,
				clientY: vertical ? pointer : across
			})
		);
	const frame = async () => {
		await new Promise(requestAnimationFrame);
		await tick();
		frames.push({
			width: along(panelNode),
			asked: asked(panelNode, vertical),
			collapsed: node.hasAttribute('data-collapsed'),
			line: lineStart() + 0.5,
			pointer,
			time: performance.now(),
			color: line(node)
		});
	};
	return {
		frames,
		send,
		async down() {
			send('pointerdown');
			await frame();
		},
		/** Moves through `points`, one per frame. */
		async to(...points: number[]) {
			for (const px of points) {
				pointer = start + (px - from) * sign;
				send('pointermove');
				await frame();
			}
		},
		async up() {
			send('pointerup');
			await frame();
		},
		async hold(count: number) {
			for (let index = 0; index < count; index++) await frame();
		}
	};
}

/**
 * Runs `act` at the start of a frame, so a motion it starts begins in that frame. Resolves to the
 * frame's time.
 */
export function inFrame(act: () => unknown) {
	return new Promise<number>((resolve) =>
		requestAnimationFrame((now) => {
			act();
			resolve(now);
		})
	);
}

/** Sends a key to a handle at the start of a frame, as the keyboard would. */
export function keyInFrame(key: string, node: Element = handle().element()) {
	return inFrame(() =>
		node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
	);
}

/** A value read in a frame, and the milliseconds from a start time to that frame. */
export interface Sample<T> {
	elapsed: number;
	value: T;
}

/** Reads `read` once a frame, from the next frame until `done` holds, for at most 5 seconds. */
export async function sample<T>(start: number, read: () => T, done: (value: T) => boolean) {
	const seen: Sample<T>[] = [];
	for (;;) {
		const now = await new Promise<number>(requestAnimationFrame);
		const value = read();
		seen.push({ elapsed: now - start, value });
		if (done(value) || now - start > 5000) return seen;
	}
}

/**
 * The state of the sized panel stays `moving` until `duration` milliseconds into the motion and
 * turns to `rest` then, give or take a frame or two, and the motion is seen at least halfway.
 */
export function expectTimed(
	seen: Sample<{ state?: string }>[],
	moving: ResizableState,
	rest: ResizableState,
	duration: number
) {
	const at = (state: ResizableState) =>
		seen.filter(({ value }) => value.state === state).map(({ elapsed }) => Math.round(elapsed));
	const during = at(moving);
	const after = at(rest);
	expect(Math.max(...during), `${moving} until ${duration}ms: ${during}`).toBeLessThanOrEqual(
		duration + 40
	);
	expect(Math.max(...during), `${moving} past half: ${during}`).toBeGreaterThanOrEqual(
		duration / 2
	);
	expect(Math.min(...after), `${rest} from ${duration}ms: ${after}`).toBeGreaterThanOrEqual(
		duration - 20
	);
}

/** The points from `from` to `to`, `step` apart. */
export function path(from: number, to: number, step = 4) {
	const points: number[] = [];
	const way = Math.sign(to - from);
	for (let px = from; way * (to - px) > 0; px += way * step) points.push(px);
	return [...points, to];
}

/**
 * The largest change of the width from one frame to the next. A frame longer than 1/60 s counts as
 * the change over 1/60 s at the same speed, so a browser that draws fewer frames, as WebKit does
 * under load, still passes a check for jumps.
 */
export const largestStep = (frames: Frame[]) =>
	Math.max(
		...frames.slice(1).map((frame, index) => {
			const previous = frames[index];
			const scale = Math.min(1, 1000 / 60 / (frame.time - previous.time));
			return Math.abs(frame.width - previous.width) * scale;
		})
	);

/** Every frame shows the length the panel's style asks for. */
export function rendersState(frames: Frame[]) {
	for (const [index, frame] of frames.entries()) {
		expect(Math.abs(frame.width - frame.asked), `frame ${index}`).toBeLessThanOrEqual(0.5);
	}
}

/** Each value an attribute of `node` takes from now on, in order. */
function attributeValues(node: Element, name: string) {
	const before: (string | null)[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records) before.push(record.oldValue);
	});
	observer.observe(node, { attributeFilter: [name], attributeOldValue: true });
	onTestFinished(() => observer.disconnect());
	return () => {
		for (const record of observer.takeRecords()) before.push(record.oldValue);
		return before.length === 0 ? [] : [...before.slice(1), node.getAttribute(name)];
	};
}

/**
 * Renders the harness and records the states of the sized panel from then on: the calls of
 * `onStateChange`, and the values that `bind:state` and `data-state` take.
 */
export async function renderStates(props: ComponentProps<typeof ResizableHarness> = {}) {
	const calls: ResizableState[] = [];
	const screen = await render(ResizableHarness, {
		...props,
		onStateChange: (next: ResizableState) => calls.push(next)
	});
	const attribute = attributeValues(panel().element(), 'data-state');
	const bound = attributeValues(state().element(), 'data-panel-state');
	return { screen, seen: () => ({ calls: [...calls], bound: bound(), attribute: attribute() }) };
}

/** Waits until the callback, the binding, and the attribute have each gone through `sequence`. */
export async function goesThrough(seen: () => object, sequence: ResizableState[], timeout = 3000) {
	await expect
		.poll(seen, { timeout })
		.toEqual({ calls: sequence, bound: sequence, attribute: sequence });
}

/** The alpha of a computed color, in any of the forms the engines serialize it in. */
export function alpha(color: string) {
	if (color === 'transparent') return 0;
	const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
	if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
	const rgba = color.match(/^rgba\((?:[^,]+,){3}\s*([\d.]+)\)$/);
	return rgba ? Number(rgba[1]) : 1;
}

export const opacity = (element: Element) => getComputedStyle(element).opacity;

/** The grip of the outer handle. */
export function gripOf() {
	const dots = handle().element().querySelector<HTMLElement>('[data-slot="resizable-grip"]');
	if (!dots) throw new Error('the handle has no grip');
	return dots;
}

/** Moves the mouse to `offset` pixels right of the outer handle's line, halfway down the group. */
export async function beside(offset: number) {
	const node = handle().element();
	await mouse(group().element(), box(node).left - box(group().element()).left + offset, 150);
}
