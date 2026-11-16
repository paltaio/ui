import { tick } from 'svelte';
import type { Part } from './clock.js';

export function box() {
	const node = document.querySelector<HTMLElement>('[data-slot="time-field"]');
	if (!node) throw new Error('no element has data-slot="time-field"');
	return node;
}

export const segments = () => [
	...box().querySelectorAll<HTMLElement>('[data-slot="time-field-segment"]')
];

export function segment(part: Part) {
	const node = box().querySelector<HTMLElement>(
		`[data-slot="time-field-segment"][data-segment="${part}"]`
	);
	if (!node) throw new Error(`no ${part} segment`);
	return node;
}

/** The text of each segment in DOM order, in parentheses while it shows its placeholder. */
export const shown = () =>
	segments().map((node) =>
		node.hasAttribute('data-placeholder') ? `(${node.textContent})` : node.textContent
	);

/** The part of the focused segment, or null when focus is elsewhere. */
export const focused = () =>
	(document.activeElement as HTMLElement | null)?.dataset.segment ?? null;

export const at = (hour: number, minute = 0) => Date.UTC(2000, 0, 1, hour, minute);

/** The day period names of a locale, for 00:00 and for 12:00. */
export const periods = (locale: string) =>
	[0, 12].map(
		(hour) =>
			new Intl.DateTimeFormat(locale, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' })
				.formatToParts(at(hour))
				.find((part) => part.type === 'dayPeriod')!.value
	);

/** Sends a keydown to the focused segment. */
export async function key(name: string) {
	const target = document.activeElement;
	if (!(target instanceof HTMLElement)) throw new Error('nothing is focused');
	const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	await tick();
	return event;
}

/** Sends a `beforeinput` to the focused segment. */
export async function input(inputType: string, data: string | null = null) {
	const target = document.activeElement;
	if (!(target instanceof HTMLElement)) throw new Error('nothing is focused');
	const event = new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	await tick();
	return event;
}

/** Types `text` one character at a time, each into the segment focused when it arrives. */
export async function type(text: string) {
	for (const data of text) await input('insertText', data);
}
