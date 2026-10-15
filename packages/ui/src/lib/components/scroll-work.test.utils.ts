import { onTestFinished } from 'vitest';

/** Where a piece of scroll-time work comes from, by the source file that queued or added it. */
export type Source = 'scroll-area' | 'message-scroller' | 'other';

/** What one `scroll` listener call or one animation-frame callback did. */
export interface Work {
	kind: 'listener' | 'frame';
	source: Source;
	/** The frame it ran in, by the watcher's own frame count. */
	frame: number;
	/** Box reads: `getBoundingClientRect` and `getClientRects`. */
	boxes: number;
	/** Reads of each scroll, client and offset size, by name. */
	reads: Record<string, number>;
	/** Inline style writes. */
	styles: number;
}

/** An animation-frame callback queued, by whom, in which frame, and whether in a scroll listener. */
export interface Queued {
	source: Source;
	frame: number;
	inScroll: boolean;
}

/** The source of the innermost component frame on the stack, skipping test files. */
function sourceOf(stack: string | undefined): Source {
	// V8 starts with the message line, Firefox and WebKit with the wrapper's frame; the wrapper is
	// in a test file and skipped either way.
	for (const line of (stack ?? '').split('\n').slice(1)) {
		if (line.includes('.test.')) continue;
		if (line.includes('/scroll-area/')) return 'scroll-area';
		if (line.includes('/message-scroller/')) return 'message-scroller';
	}
	return 'other';
}

/**
 * From now on until the test ends, notes the work of every `scroll` listener added and of every
 * animation-frame callback queued: box reads, size reads and inline style writes, with where each
 * comes from. Frames are counted by an animation-frame loop of the watcher's own, which runs first
 * in each frame.
 */
export function watchScrollWork() {
	const listeners: Work[] = [];
	const callbacks: Work[] = [];
	const queued: Queued[] = [];
	const added: Source[] = [];
	let current: Work | null = null;
	let frame = 0;
	let running = true;
	const restore: (() => void)[] = [];

	const raf = window.requestAnimationFrame.bind(window);
	const tick = () => {
		if (!running) return;
		frame++;
		raf(tick);
	};
	raf(tick);

	const wrapGetter = (proto: object, name: string) => {
		const descriptor = Object.getOwnPropertyDescriptor(proto, name);
		const get = descriptor?.get;
		if (!descriptor || !get) return;
		Object.defineProperty(proto, name, {
			...descriptor,
			get(this: Element) {
				if (current) current.reads[name] = (current.reads[name] ?? 0) + 1;
				return get.call(this);
			}
		});
		restore.push(() => Object.defineProperty(proto, name, descriptor));
	};
	for (const name of [
		'scrollTop',
		'scrollHeight',
		'clientHeight',
		'scrollLeft',
		'scrollWidth',
		'clientWidth',
		'clientTop',
		'clientLeft'
	]) {
		wrapGetter(Element.prototype, name);
	}
	for (const name of ['offsetTop', 'offsetLeft', 'offsetHeight', 'offsetWidth']) {
		wrapGetter(HTMLElement.prototype, name);
	}
	const proto = Element.prototype;
	const rect = proto.getBoundingClientRect;
	const rects = proto.getClientRects;
	proto.getBoundingClientRect = function (this: Element) {
		if (current) current.boxes++;
		return rect.call(this);
	};
	proto.getClientRects = function (this: Element) {
		if (current) current.boxes++;
		return rects.call(this);
	};
	restore.push(() => {
		proto.getBoundingClientRect = rect;
		proto.getClientRects = rects;
	});

	// Inline style writes: every property setter on the style declaration's prototype chain, and
	// `setProperty`.
	const seen = new Set<string>();
	for (
		let p: object | null = Object.getPrototypeOf(document.body.style);
		p && p !== Object.prototype;
		p = Object.getPrototypeOf(p)
	) {
		for (const name of Object.getOwnPropertyNames(p)) {
			if (seen.has(name)) continue;
			const descriptor = Object.getOwnPropertyDescriptor(p, name);
			const set = descriptor?.set;
			if (!descriptor || !set || !descriptor.configurable) continue;
			seen.add(name);
			const owner = p;
			Object.defineProperty(owner, name, {
				...descriptor,
				set(this: CSSStyleDeclaration, value: unknown) {
					if (current) current.styles++;
					set.call(this, value);
				}
			});
			restore.push(() => Object.defineProperty(owner, name, descriptor));
		}
	}
	const declaration = CSSStyleDeclaration.prototype;
	const setProperty = declaration.setProperty;
	const removeProperty = declaration.removeProperty;
	declaration.setProperty = function (
		this: CSSStyleDeclaration,
		...args: Parameters<CSSStyleDeclaration['setProperty']>
	) {
		if (current) current.styles++;
		return setProperty.apply(this, args);
	};
	declaration.removeProperty = function (this: CSSStyleDeclaration, property: string) {
		if (current) current.styles++;
		return removeProperty.call(this, property);
	};
	restore.push(() => {
		declaration.setProperty = setProperty;
		declaration.removeProperty = removeProperty;
	});

	const run = <T>(work: Work, list: Work[], fn: () => T) => {
		const outer = current;
		current = work;
		try {
			return fn();
		} finally {
			current = outer;
			list.push(work);
		}
	};

	window.requestAnimationFrame = (callback: FrameRequestCallback) => {
		const source = sourceOf(new Error().stack);
		queued.push({ source, frame, inScroll: current?.kind === 'listener' });
		return raf((time) =>
			run({ kind: 'frame', source, frame, boxes: 0, reads: {}, styles: 0 }, callbacks, () =>
				callback(time)
			)
		);
	};
	restore.push(() => {
		window.requestAnimationFrame = raf;
	});

	const wrapped = new WeakMap<object, EventListener>();
	const add = EventTarget.prototype.addEventListener;
	const remove = EventTarget.prototype.removeEventListener;
	EventTarget.prototype.addEventListener = function (
		this: EventTarget,
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: boolean | AddEventListenerOptions
	) {
		if (type !== 'scroll' || !listener) return add.call(this, type, listener, options);
		const handler = listener;
		const source = sourceOf(new Error().stack);
		added.push(source);
		let wrapper = wrapped.get(handler);
		if (!wrapper) {
			wrapper = function (this: EventTarget, event: Event) {
				return run(
					{ kind: 'listener', source, frame, boxes: 0, reads: {}, styles: 0 },
					listeners,
					() =>
						typeof handler === 'function' ? handler.call(this, event) : handler.handleEvent(event)
				);
			};
			wrapped.set(handler, wrapper);
		}
		return add.call(this, type, wrapper, options);
	};
	EventTarget.prototype.removeEventListener = function (
		this: EventTarget,
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: boolean | EventListenerOptions
	) {
		const wrapper = listener ? wrapped.get(listener) : undefined;
		return remove.call(this, type, wrapper ?? listener, options);
	};
	restore.push(() => {
		EventTarget.prototype.addEventListener = add;
		EventTarget.prototype.removeEventListener = remove;
	});

	onTestFinished(() => {
		running = false;
		for (const fn of restore.reverse()) fn();
	});
	return {
		/** The current frame, by the watcher's count. */
		get frame() {
			return frame;
		},
		/** The source of each `scroll` listener added, in order. */
		added,
		/** Each `scroll` listener call. */
		listeners,
		/** Each animation-frame callback run. */
		callbacks,
		/** Each animation-frame callback queued. */
		queued
	};
}

/** The reads of a piece of work other than `allowed`, and any read of an allowed size twice. */
export function readsBeyond(work: Work, allowed: string[]) {
	return Object.entries(work.reads).filter(([name, count]) => !allowed.includes(name) || count > 1);
}
