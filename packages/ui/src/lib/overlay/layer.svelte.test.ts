import { expect, onTestFinished, test } from 'vitest';
import { Layer } from './layer.js';

/** A content element in the document for the test, and a button in it. */
function content() {
	const node = document.createElement('div');
	const button = document.createElement('button');
	node.append(button);
	document.body.append(node);
	onTestFinished(() => node.remove());
	return [node, button] as const;
}

test('a layer contains its content and the content of its open nested layers', () => {
	let innerOpen = true;
	const outer = new Layer(undefined, () => true);
	const inner = new Layer(outer, () => innerOpen);
	const [outerNode, outerButton] = content();
	const [innerNode, innerButton] = content();
	const [elsewhere] = content();
	outer.attach(outerNode);
	const detach = inner.attach(innerNode);

	expect(outer.contains(outerButton)).toBe(true);
	expect(outer.contains(innerButton)).toBe(true);
	expect(outer.contains(elsewhere)).toBe(false);
	expect(inner.contains(outerNode)).toBe(false);

	innerOpen = false;
	expect(outer.contains(innerNode)).toBe(false);

	innerOpen = true;
	detach();
	expect(outer.contains(innerNode)).toBe(false);
	expect(inner.contains(innerNode)).toBe(false);
});

test('only the deepest open layer is innermost', () => {
	let middleOpen = true;
	let innerOpen = true;
	const outer = new Layer(undefined, () => true);
	const middle = new Layer(outer, () => middleOpen);
	const inner = new Layer(middle, () => innerOpen);
	outer.attach(content()[0]);
	middle.attach(content()[0]);
	inner.attach(content()[0]);

	expect([outer.innermost, middle.innermost, inner.innermost]).toEqual([false, false, true]);
	innerOpen = false;
	expect([outer.innermost, middle.innermost]).toEqual([false, true]);
	middleOpen = false;
	expect(outer.innermost).toBe(true);
});
