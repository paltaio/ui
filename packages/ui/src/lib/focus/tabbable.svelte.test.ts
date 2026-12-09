import { expect, onTestFinished, test, vi } from 'vitest';
import { firstTabbable, inTabOrder, tabbables, tabindexSkips } from './tabbable.js';

/** A container in the document with the given markup. */
function container(html: string) {
	const node = document.createElement('div');
	node.innerHTML = html;
	document.body.append(node);
	onTestFinished(() => node.remove());
	return node;
}

const ids = (elements: HTMLElement[]) => elements.map((element) => element.id);
const element = (id: string) => document.getElementById(id) as HTMLElement;

test('tabbables lists the elements Tab stops on, in document order', () => {
	const node = container(`
		<a id="link" href="#"></a>
		<a id="anchor"></a>
		<button id="button"></button>
		<button id="disabled" disabled></button>
		<fieldset disabled><input id="in-fieldset" /></fieldset>
		<input id="hidden-input" type="hidden" />
		<input id="input" />
		<div id="div" tabindex="0"></div>
		<button id="negative" tabindex="-1"></button>
		<div id="editable" contenteditable></div>
		<div id="plain"></div>
	`);

	expect(ids(tabbables(node))).toEqual(['link', 'button', 'input', 'div', 'editable']);
});

test('tabbables leaves out inert subtrees and elements that do not show', () => {
	const node = container(`
		<div inert><button id="inert"></button></div>
		<button id="display-none" style="display: none"></button>
		<div style="visibility: hidden">
			<button id="invisible"></button>
			<button id="visible" style="visibility: visible"></button>
		</div>
		<div hidden><button id="in-hidden"></button></div>
		<button id="shown"></button>
	`);

	expect(ids(tabbables(node))).toEqual(['visible', 'shown']);
});

test('a radio group is one stop: the checked radio, or each radio while none is', () => {
	const node = container(`
		<input id="a1" type="radio" name="a" />
		<input id="a2" type="radio" name="a" checked />
		<input id="b1" type="radio" name="b" />
		<input id="b2" type="radio" name="b" />
	`);

	expect(ids(tabbables(node))).toEqual(['a2', 'b1', 'b2']);
});

test('inTabOrder reads only the element, so one that does not render or is inert still counts', () => {
	container(`
		<button id="display-none" style="display: none"></button>
		<div inert><button id="inert"></button></div>
		<button id="disabled" disabled></button>
		<button id="negative" tabindex="-1"></button>
	`);

	expect(inTabOrder(element('display-none'))).toBe(true);
	expect(inTabOrder(element('inert'))).toBe(true);
	expect(inTabOrder(element('disabled'))).toBe(false);
	expect(inTabOrder(element('negative'))).toBe(false);
});

test('tabindexSkips holds for a negative tabindex only', () => {
	container(`
		<div id="editable" contenteditable></div>
		<button id="disabled" disabled></button>
		<div id="zero" tabindex="0"></div>
		<div id="negative" tabindex="-1"></div>
	`);

	expect(tabindexSkips(element('editable'))).toBe(false);
	expect(tabindexSkips(element('disabled'))).toBe(false);
	expect(tabindexSkips(element('zero'))).toBe(false);
	expect(tabindexSkips(element('negative'))).toBe(true);
});

test('firstTabbable stops at the first matching visible tab stop without checking later elements', () => {
	const node = container(`
		<button id="skipped" data-skip></button>
		<button id="match"></button>
		<button id="after-1"></button>
		<button id="after-2"></button>
	`);
	const spy = vi.spyOn(HTMLElement.prototype, 'checkVisibility');
	onTestFinished(() => spy.mockRestore());

	expect(firstTabbable(node)).toBe(element('skipped'));
	expect(spy.mock.contexts).toEqual([element('skipped')]);

	spy.mockClear();
	expect(firstTabbable(node, (el) => !el.hasAttribute('data-skip'))).toBe(element('match'));
	expect(spy.mock.contexts).toEqual([element('skipped'), element('match')]);

	expect(firstTabbable(node, () => false)).toBeNull();
});
