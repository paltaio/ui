import { page } from 'vitest/browser';

/** The row or the part of the transcript harness with this number. */
export function row(id: number) {
	const node = page
		.getByTestId('root')
		.element()
		.querySelector<HTMLElement>(`[data-message="${id}"], [data-part="${id}"]`);
	if (!node) throw new Error(`row ${id} is not rendered`);
	return node;
}

/** The element of a part inside `node`, by its `data-slot`. */
export function inside(node: Element, name: string) {
	const found = node.querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!found) throw new Error(`no ${name} inside`);
	return found;
}

const names = ['palta-enter', 'palta-enter-still', 'palta-question-unfold'];

/** The arrival animations of `node` and everything in it. */
export const arrivals = (node: Element) =>
	node
		.getAnimations({ subtree: true })
		.filter(
			(animation): animation is CSSAnimation =>
				animation instanceof CSSAnimation && names.includes(animation.animationName)
		);

/** The element an animation runs on. */
export const target = (animation: Animation) => (animation.effect as KeyframeEffect).target;

/** Each arrival animation in `node` as its element and its name. */
export const running = (node: Element) =>
	arrivals(node).map((animation) => [target(animation), animation.animationName]);
