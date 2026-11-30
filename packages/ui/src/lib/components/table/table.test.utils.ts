import { expect } from 'vitest';
import { page } from 'vitest/browser';
import { computed, near, rect } from '../style.test.utils.js';

export const transparent = 'rgba(0, 0, 0, 0)';

/** The `<table>` named `name`. */
export const table = (name: string) =>
	page.getByRole('table', { name }).element() as HTMLTableElement;

/** The row with the test id `id`. */
export const row = (id: string) => page.getByTestId(id).element() as HTMLTableRowElement;

/** A CSS length in pixels, as a block size inside `within` computes it. */
export const px = (length: string, within: Element) =>
	Number.parseFloat(computed('block-size', length, within));

/** The scroll container around a table. */
export function containerOf(node: Element) {
	const found = node.closest<HTMLElement>('.palta-table-container');
	if (!found) throw new Error('scroll container not rendered');
	return found;
}

/** The scroll viewport around a table. */
export function viewportOf(node: Element) {
	const found = containerOf(node).querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
	if (!found) throw new Error('viewport not rendered');
	return found;
}

/** The layers of a computed `box-shadow`. */
export const layers = (shadow: string) => shadow.split(/,(?![^(]*\))/).map((layer) => layer.trim());

/** Whether the `::after` of `cell` draws an inset shadow layer at `offset`, such as `0px -1px`. */
export const hasInset = (cell: Element, offset: string) =>
	layers(getComputedStyle(cell, '::after').boxShadow).some((layer) =>
		new RegExp(`(^|\\s)${offset} 0px 0px inset`).test(layer)
	);

/** The height `--palta-table-body-row-h` gives a box inside the scroll container around `node`. */
export function bodyRowHeight(node: Element) {
	const probe = document.createElement('div');
	probe.style.position = 'absolute';
	probe.style.blockSize = 'var(--palta-table-body-row-h)';
	containerOf(node).append(probe);
	const height = rect(probe).height;
	probe.remove();
	return height;
}

/** Fails unless every box of `actual` is within 1px of the same box of `expected`. */
export function expectSameBoxes(actual: number[][], expected: number[][], what = 'box') {
	expect(actual).toHaveLength(expected.length);
	actual.forEach((box, index) =>
		box.forEach((value, side) =>
			near(value, expected[index][side], `${what} ${index} side ${side}`)
		)
	);
}

/** The left edge of the first character of text inside `node`. */
export function textStart(node: Element) {
	const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
	for (let text = walker.nextNode(); text; text = walker.nextNode()) {
		const first = text.textContent?.search(/\S/) ?? -1;
		if (first < 0) continue;
		const range = document.createRange();
		range.setStart(text, first);
		range.setEnd(text, first + 1);
		return range.getBoundingClientRect().left;
	}
	throw new Error('no text inside the node');
}
