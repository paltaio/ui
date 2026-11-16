import { on } from 'svelte/events';
import { SvelteSet } from 'svelte/reactivity';
import type { Direction } from '../../config/context.js';
import { milliseconds } from '../../motion/time.js';

/** A chip: the key of its value and the text it shows. */
export interface Chip {
	readonly key: string;
	readonly label: string;
}

export interface ChipsOptions {
	/** The chips, in value order, each key once. */
	items(): readonly Chip[];
	dir(): Direction;
	/** The box that holds the chips and the field. */
	box(): HTMLElement | null;
	/** The text field. */
	field(): HTMLElement | null;
	/** Removes the value of the chip for the user. */
	remove(key: string): void;
}

/**
 * A chip on the page. A removed chip stays until its fade ends: `out` of flow at the place it
 * showed, or `held` in its place while a pointer is over the chips.
 */
export interface ShownChip extends Chip {
	readonly leaving: 'out' | 'held' | null;
	/**
	 * Where a leaving chip showed, in the box's padding box, its width and its opacity. Only a chip
	 * that leaves out of flow takes the place and width.
	 */
	readonly place: {
		x: number;
		y: number;
		width: number;
		opacity: number;
	} | null;
}

/**
 * Text that left the field, shown where the field's text started while it fades, in the box's
 * padding box: from its left edge, or its right edge right to left. `width` is the field's text
 * width and `scroll` how far the field had scrolled its text.
 */
export interface Handover {
	readonly id: number;
	readonly text: string;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
	readonly scroll: number;
	readonly rtl: boolean;
}

/** A removed chip until its fade ends, shown after the chip of `after`, or first when `null`. */
interface Leaving extends ShownChip {
	readonly after: string | null;
}

/** Where the parts of the box show, before an update of the chips. */
interface Reading {
	height: number;
	parts: { node: HTMLElement; x: number; y: number }[];
	chips: { key: string; place: NonNullable<ShownChip['place']> }[];
}

/** Arrow keys with these held are the browser's, such as Alt+ArrowLeft for Back. */
const modified = (event: KeyboardEvent) => event.altKey || event.ctrlKey || event.metaKey;

const removeSelector = '[data-chip-remove]:not([data-leaving] *)';

/** Whether an event's target is in a chip's remove button. */
export function isRemoveButton(target: EventTarget | null) {
	return target instanceof Element && target.closest('[data-chip-remove]') !== null;
}

/**
 * The chips of a field that holds several values: the keys that reach them from the field and
 * move between their remove buttons, the chips that are leaving, and their motion. A chip that
 * arrives fades in, a removed chip fades out of the flow while the chips after it and the field
 * slide to their new places, and the box changes height over the same time. A chip removed while
 * a pointer is over the chips keeps its space until the pointer leaves, so nothing moves under it.
 */
export class Chips {
	readonly #options: ChipsOptions;
	/** The chips that show, the leaving ones among them. */
	readonly shown: readonly ShownChip[];
	#leaving: readonly Leaving[] = $state.raw([]);
	#handovers: readonly Handover[] = $state.raw([]);
	#lastHandover = 0;
	/** The handed-over text of the edit under way, and the first chip that edit adds. */
	#handing: number | null = null;
	#arriving: string | null = null;
	/** The chips as the last update took them. */
	#previous: readonly Chip[] = [];
	/** The keys of the chips that run their arrival. */
	readonly #entering = new SvelteSet<string>();
	/** The list, while it renders. */
	#list: HTMLElement | null = null;
	#rendered = false;
	#over = false;
	#reading: Reading | null = null;
	#animations: Animation[] = [];

	constructor(options: ChipsOptions) {
		this.#options = options;
		this.shown = $derived(merge(options.items(), this.#leaving));
	}

	get dir() {
		return this.#options.dir();
	}

	get items() {
		return this.#options.items();
	}

	/**
	 * The field's `aria-describedby`: while there are chips, the id of the element that holds their
	 * labels, then the ids the consumer passed.
	 */
	describedBy(labelsId: string, consumer: string | null | undefined) {
		return (
			[this.items.length > 0 ? labelsId : undefined, consumer]
				.filter((id): id is string => !!id)
				.join(' ') || undefined
		);
	}

	/** Whether the chip of `key` runs its arrival. */
	entering(key: string) {
		return this.#entering.has(key);
	}

	/** Ends the arrival of the chip of `key`. */
	entered(key: string) {
		this.#entering.delete(key);
	}

	/**
	 * Keeps the list element while it renders, and tracks whether a mouse or pen is over it. When
	 * it leaves, the spaces of the chips held for it close.
	 */
	attachList = (node: HTMLElement) => {
		this.#list = node;
		const off = [
			on(node, 'pointerenter', (event) => {
				if (event.pointerType !== 'touch') this.#over = true;
			}),
			on(node, 'pointerleave', (event) => {
				if (event.pointerType !== 'touch') this.#release();
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#over = false;
			if (this.#list === node) this.#list = null;
		};
	};

	/**
	 * Closes the spaces of the held chips. One still fading leaves out of flow from where it shows,
	 * and its fade goes on.
	 */
	#release() {
		this.#over = false;
		if (!this.#leaving.some((chip) => chip.leaving === 'held')) return;
		this.#read();
		const reading = this.#reading;
		this.#leaving = this.#leaving.flatMap((chip): Leaving[] => {
			if (chip.leaving !== 'held') return [chip];
			const place = reading?.chips.find((read) => read.key === chip.key)?.place;
			if (!place || place.opacity <= 0) return [];
			// The fade runs on from where it is; the opacity it started from stays.
			return [{ ...chip, leaving: 'out', place: { ...place, opacity: chip.place?.opacity ?? 1 } }];
		});
	}

	/**
	 * Forgets everything the rendered list held, as when it unmounts, so a list rendered again
	 * shows its chips at once.
	 */
	reset() {
		this.#rendered = false;
		this.#over = false;
		this.#reading = null;
		this.#previous = [];
		this.#leaving = [];
		this.#entering.clear();
		this.#handovers = [];
		this.#handing = null;
		this.#arriving = null;
		for (const animation of this.#animations) animation.cancel();
		this.#animations = [];
	}

	/** The text that left the field, while it fades. */
	get handovers() {
		return this.#handovers;
	}

	/**
	 * Keeps `text`, which is about to leave the field, where the field shows it while it fades.
	 * Call it before the field empties: its place exists only until then.
	 */
	handover(text: string) {
		const box = this.#options.box();
		const field = this.#options.field();
		if (!box || !field || !this.#rendered || text === '') return;
		const origin = box.getBoundingClientRect();
		const start = textStart(field, origin);
		this.#lastHandover += 1;
		this.#handing = this.#lastHandover;
		this.#handovers = [
			...this.#handovers,
			{
				id: this.#lastHandover,
				text,
				x: start.rtl ? box.clientLeft + box.clientWidth - start.x : start.x - box.clientLeft,
				y: start.y - box.clientTop,
				width: start.width,
				height: start.height,
				scroll: Math.abs(field.scrollLeft),
				rtl: start.rtl
			}
		];
	}

	/** Takes out a handed-over text whose fade ended. */
	handedOver(id: number) {
		this.#handovers = this.#handovers.filter((handover) => handover.id !== id);
	}

	/** The remove buttons of the chips that stay, in order. */
	#buttons(): HTMLButtonElement[] {
		return [...(this.#list?.querySelectorAll<HTMLButtonElement>(removeSelector) ?? [])];
	}

	/**
	 * Backspace and the arrow toward the chips. Call it for a key in an empty field outside a
	 * composition. Returns whether it took the key.
	 */
	fieldKeydown(event: KeyboardEvent): boolean {
		const items = this.#options.items();
		if (items.length === 0) return false;
		if (event.key === 'Backspace') {
			// A held Backspace that emptied the field stops there.
			if (!event.repeat) this.#options.remove(items[items.length - 1].key);
			return true;
		}
		if (event.key !== (this.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft') || modified(event)) {
			return false;
		}
		const last = this.#buttons().at(-1);
		if (!last) return false;
		event.preventDefault();
		last.focus();
		return true;
	}

	/**
	 * Listeners for the remove button of the chip of `key`. Its activation focuses the field and
	 * removes the chip. The arrows move between the buttons and on to the field; Backspace and
	 * Delete focus the button before or after, then remove the chip.
	 */
	attachRemove = (key: string) => (node: HTMLButtonElement) => {
		const off = [
			on(node, 'click', () => {
				this.#options.field()?.focus();
				this.#options.remove(key);
			}),
			on(node, 'keydown', (event) => this.#removeKeydown(event, node, key))
		];
		return () => {
			for (const stop of off) stop();
		};
	};

	#removeKeydown(event: KeyboardEvent, node: HTMLButtonElement, key: string) {
		const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
		if (arrow ? modified(event) : event.key !== 'Backspace' && event.key !== 'Delete') return;
		// A held Backspace or Delete removes one chip.
		if (!arrow && event.repeat) return;
		event.preventDefault();
		const buttons = this.#buttons();
		const index = buttons.indexOf(node);
		const before = buttons[index - 1];
		const after = buttons[index + 1] ?? this.#options.field();
		if (arrow) {
			// At the first chip the key goes nowhere.
			(event.key === (this.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft') ? before : after)?.focus();
			return;
		}
		// Focus moves while every chip is still in the page.
		(event.key === 'Backspace' ? (before ?? after) : after)?.focus();
		this.#options.remove(key);
	}

	/**
	 * Takes the chips the options hold now, before the DOM updates: reads where everything shows,
	 * keeps each removed chip as a leaving one, and marks the new ones as arriving.
	 */
	update() {
		const items = this.#options.items();
		const keys = items.map((item) => item.key);
		const previous = this.#previous;
		const before = previous.map((item) => item.key);
		this.#previous = items;
		if (!this.#rendered) return;
		this.#read();
		const reading = this.#reading;
		// A chip added again while it leaves arrives again.
		const leaving = this.#leaving.filter((chip) => !keys.includes(chip.key));
		this.#arriving = null;
		for (const item of items) {
			if (before.includes(item.key)) continue;
			this.#entering.add(item.key);
			this.#arriving ??= item.key;
		}
		for (const [index, chip] of previous.entries()) {
			const place = reading?.chips.find((read) => read.key === chip.key)?.place;
			if (keys.includes(chip.key) || !place) continue;
			const after = index > 0 ? previous[index - 1].key : null;
			leaving.push({
				...chip,
				leaving: this.#over ? 'held' : 'out',
				place,
				after
			});
		}
		this.#leaving = leaving;
	}

	/** Takes out a leaving chip whose fade ended, unless it holds its space. */
	ended(key: string) {
		this.#leaving = this.#leaving.filter((chip) => !(chip.key === key && chip.leaving === 'out'));
	}

	/** Reads where the box, the field and each chip show, and stops the moves that run. */
	#read() {
		const box = this.#options.box();
		if (!box) return;
		const origin = box.getBoundingClientRect();
		const parts: Reading['parts'] = [];
		const chips: Reading['chips'] = [];
		const field = this.#options.field();
		if (field) {
			const { x, y } = textStart(field, origin);
			parts.push({ node: field, x, y });
		}
		for (const node of this.#list?.querySelectorAll<HTMLElement>(':scope > [data-chip]') ?? []) {
			const rect = node.getBoundingClientRect();
			const at = { x: rect.left - origin.left, y: rect.top - origin.top };
			parts.push({ node, ...at });
			const key = node.dataset.key;
			if (key === undefined || node.dataset.leaving === 'out') continue;
			// The place in the box's padding box, where an out-of-flow chip is placed.
			chips.push({
				key,
				place: {
					x: at.x - box.clientLeft,
					y: at.y - box.clientTop,
					width: rect.width,
					opacity: Number(getComputedStyle(node).opacity)
				}
			});
		}
		this.#reading = { height: origin.height, parts, chips };
		for (const animation of this.#animations) animation.cancel();
		this.#animations = [];
		// The box keeps its height through the update. Laid out at a shorter height, a page scrolled
		// to its end would scroll up by the difference at once.
		box.style.height = `${origin.height}px`;
	}

	/**
	 * After the DOM updated: moves each part that the update moved from where it showed to its new
	 * place, and the box from its old height to its new one.
	 */
	play() {
		this.#rendered = true;
		const reading = this.#reading;
		this.#reading = null;
		const box = this.#options.box();
		if (!reading || !box) return;
		const style = getComputedStyle(box);
		const duration = milliseconds(style.getPropertyValue('--palta-chips-move'));
		const easing = style.getPropertyValue('--palta-ease-standard').trim() || 'ease';
		const origin = box.getBoundingClientRect();
		const moves: [HTMLElement, number, number][] = [];
		for (const { node, ...from } of reading.parts) {
			if (!node.isConnected || node.dataset.leaving !== undefined) continue;
			const to = node === this.#options.field() ? textStart(node, origin) : offset(node, origin);
			moves.push([node, from.x - to.x, from.y - to.y]);
		}
		const height = naturalHeight(box, this.#options.field(), origin, style);
		const handing = this.#handing;
		const arriving = this.#arriving;
		this.#handing = null;
		this.#arriving = null;
		const hint = this.#handovers.find((handover) => handover.id === handing);
		const settle =
			hint && arriving !== null ? settleHandover(box, style, hint, arriving) : undefined;
		// No layout runs between here and the animations, so the box never shows its new height
		// before they start.
		box.style.height = '';
		if (!(duration > 0)) return;
		settle?.();
		const options = { duration, easing };
		for (const [node, dx, dy] of moves) {
			if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
			this.#animations.push(
				node.animate({ transform: [`translate(${dx}px, ${dy}px)`, 'none'] }, options)
			);
		}
		if (height !== null && Math.abs(reading.height - height) >= 0.5) {
			this.#animations.push(
				box.animate({ height: [`${reading.height}px`, `${height}px`] }, options)
			);
		}
	}
}

/**
 * Baseline gaps under this many pixels are on one line; the next line is a 20px chip and a 4px
 * gap away.
 */
const sameLine = 8;

/**
 * Reads how far the handed-over text must move onto the text baseline of the chip of `key`, and
 * returns what moves it as that chip arrives, on the arrival's time and curve. Each holds an empty
 * inline-block at its baseline.
 */
function settleHandover(box: HTMLElement, style: CSSStyleDeclaration, hint: Handover, key: string) {
	const node = box.querySelector<HTMLElement>(`[data-handover="${hint.id}"]`);
	const chip = [...box.querySelectorAll<HTMLElement>('[data-chip]')].find(
		(other) => other.dataset.key === key
	);
	const from = node?.querySelector<HTMLElement>('.palta-chip-baseline');
	const to = chip?.querySelector<HTMLElement>('.palta-chip-baseline');
	if (!node || !chip || !from || !to) return;
	// The chip runs its arrival transform: its baseline is read within it, and the chip's place
	// from its layout offset, which leaves transforms out.
	const baseline = (marker: HTMLElement, holder: HTMLElement) =>
		marker.getBoundingClientRect().top - holder.getBoundingClientRect().top;
	const dy = chip.offsetTop + baseline(to, chip) - (hint.y + baseline(from, node));
	// A chip on another line is elsewhere: the text fades where it showed.
	if (Math.abs(dy) < 0.25 || Math.abs(dy) >= sameLine) return;
	const duration = milliseconds(style.getPropertyValue('--palta-duration-quick'));
	const easing = style.getPropertyValue('--palta-ease-enter').trim() || 'ease';
	return () => {
		node.animate({ translate: ['0 0', `0 ${dy}px`] }, { duration, easing, fill: 'forwards' });
	};
}

/**
 * The height the box takes once its pinned height goes: the field is the last item, so its line is
 * the last line. `null` without a field.
 */
function naturalHeight(
	box: HTMLElement,
	field: HTMLElement | null,
	origin: DOMRect,
	style: CSSStyleDeclaration
) {
	if (!field) return null;
	const bottom =
		field.getBoundingClientRect().bottom -
		origin.top +
		parseFloat(style.paddingBottom) +
		parseFloat(style.borderBottomWidth);
	return Math.max(bottom, parseFloat(style.minHeight) || 0);
}

/** The chips in value order, each leaving chip after the chip it followed, or last when that one is gone. */
function merge(items: readonly Chip[], leaving: readonly Leaving[]): ShownChip[] {
	const shown: ShownChip[] = items.map((item) => ({
		...item,
		leaving: null,
		place: null
	}));
	for (const chip of leaving) {
		const before = chip.after === null ? -1 : shown.findIndex((other) => other.key === chip.after);
		const at = chip.after !== null && before === -1 ? shown.length : before + 1;
		shown.splice(at, 0, chip);
	}
	return shown;
}

function offset(node: HTMLElement, origin: DOMRect) {
	const rect = node.getBoundingClientRect();
	return { x: rect.left - origin.left, y: rect.top - origin.top };
}

/** Where the text of a field starts, in the box, and the box its text shows in. */
function textStart(field: HTMLElement, origin: DOMRect) {
	const rect = field.getBoundingClientRect();
	const style = getComputedStyle(field);
	const rtl = style.direction === 'rtl';
	const start = parseFloat(rtl ? style.paddingRight : style.paddingLeft);
	const end = parseFloat(rtl ? style.paddingLeft : style.paddingRight);
	const x = rtl ? rect.right - start - origin.left : rect.left + start - origin.left;
	return {
		x,
		y: rect.top - origin.top,
		width: rect.width - start - end,
		height: rect.height,
		rtl
	};
}
