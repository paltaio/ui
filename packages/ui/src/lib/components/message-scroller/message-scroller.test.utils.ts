import { onTestFinished, vi } from 'vitest';
import { page } from 'vitest/browser';

/** The two ways the transcript runs: on CSS scroll anchoring, and on the script fallback. */
export const modes = [
	{ name: 'with scroll anchoring', native: true },
	{ name: 'without scroll anchoring', native: false }
] as const;

/** The parts of the harness transcript. */
export function parts() {
	const root = page.getByTestId('root').element() as HTMLElement;
	const find = (selector: string) => {
		const node = root.querySelector<HTMLElement>(selector);
		if (!node) throw new Error(`${selector} is not rendered`);
		return node;
	};
	const viewport = find('[data-slot="scroll-area-viewport"]');
	return {
		root,
		area: find('[data-slot="scroll-area"]'),
		viewport,
		start: find('[data-slot="message-scroller-start"]'),
		messages: find('[data-slot="message-scroller-messages"]'),
		end: find('[data-slot="message-scroller-end"]'),
		jump: find('[data-slot="message-scroller-jump"]'),
		status: find('[data-slot="message-scroller-status"]'),
		bar: find('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]'),
		thumb: find('[data-slot="scroll-area-thumb"]')
	};
}

/** The message with this number. */
export function message(id: number) {
	const node = page
		.getByTestId('root')
		.element()
		.querySelector<HTMLElement>(`[data-message="${id}"]`);
	if (!node) throw new Error(`message ${id} is not rendered`);
	return node;
}

/** The top and bottom of the viewport's content box, where the transcript shows. */
export function edgesOf(viewport: HTMLElement) {
	const top = viewport.getBoundingClientRect().top + viewport.clientTop;
	return { top, bottom: top + viewport.clientHeight };
}

/** Pixels of transcript below the viewport's bottom edge: 0 at the end. */
export const fromEnd = (viewport: HTMLElement, end: HTMLElement) =>
	end.getBoundingClientRect().bottom - edgesOf(viewport).bottom;

/** Scrolls the viewport to `px` pixels above its end. */
export function awayBy(viewport: HTMLElement, px: number) {
	viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight - px;
}

/** Scrolls the viewport to its end. */
export function toEnd(viewport: HTMLElement) {
	viewport.scrollTop = viewport.scrollHeight;
}

/** The top of `node` from the top edge of the viewport. */
export const topIn = (viewport: HTMLElement, node: HTMLElement) =>
	node.getBoundingClientRect().top - edgesOf(viewport).top;

/**
 * Takes away CSS scroll anchoring, as in Safari 26 and earlier: `CSS.supports` answers false for
 * `overflow-anchor`, and every element gets `overflow-anchor: none`. Call it before rendering.
 */
export function withoutScrollAnchoring() {
	const supports = CSS.supports.bind(CSS);
	const spy = vi
		.spyOn(CSS, 'supports')
		.mockImplementation((property: string, value?: string) =>
			property.includes('overflow-anchor')
				? false
				: value === undefined
					? supports(property)
					: supports(property, value)
		);
	const style = document.createElement('style');
	style.textContent = '* { overflow-anchor: none !important; }';
	document.head.append(style);
	onTestFinished(() => {
		style.remove();
		spy.mockRestore();
	});
}

type Writer = 'scrollTo' | 'scrollBy' | 'scrollIntoView' | 'scrollTop';

/**
 * From now on until the test ends, counts the scroll writes of every element: `scrollTo`,
 * `scrollBy`, `scrollIntoView` and the `scrollTop` setter. Returns the list of writes so far.
 */
export function countScrollWrites() {
	const writes: { kind: Writer; target: Element }[] = [];
	const proto = Element.prototype;
	const descriptor = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
	const setter = descriptor?.set;
	if (!descriptor || !setter) throw new Error('no scrollTop setter on Element');
	Object.defineProperty(proto, 'scrollTop', {
		...descriptor,
		set(this: Element, value: number) {
			writes.push({ kind: 'scrollTop', target: this });
			setter.call(this, value);
		}
	});
	const methods = ['scrollTo', 'scrollBy', 'scrollIntoView'] as const;
	const originals = methods.map((kind) => [kind, proto[kind]] as const);
	for (const [kind, original] of originals) {
		const wrapped = function (this: Element, ...args: unknown[]) {
			writes.push({ kind, target: this });
			return (original as (...a: unknown[]) => void).apply(this, args);
		};
		Object.defineProperty(proto, kind, { value: wrapped, configurable: true, writable: true });
	}
	onTestFinished(() => {
		Object.defineProperty(proto, 'scrollTop', descriptor);
		for (const [kind, original] of originals) {
			Object.defineProperty(proto, kind, { value: original, configurable: true, writable: true });
		}
	});
	return writes;
}
