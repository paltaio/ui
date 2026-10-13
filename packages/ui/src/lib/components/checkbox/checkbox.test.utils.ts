import { page } from 'vitest/browser';

export const rollback = () => page.getByRole('checkbox', { name: 'Roll back' });
export const node = () => rollback().element() as HTMLInputElement;

/** The check mark and dash transitions running on the box, by property, with their timing. */
export const marks = (element: Element) =>
	Object.fromEntries(
		element
			.getAnimations()
			.filter(
				(animation): animation is CSSTransition =>
					animation instanceof CSSTransition &&
					animation.transitionProperty.startsWith('--palta-checkbox-')
			)
			.map((animation) => [animation.transitionProperty, animation.effect!.getTiming()])
	);

/** How much of each mark is drawn. */
export const drawn = (element: Element) =>
	['tick', 'stem', 'dash'].map((mark) =>
		Number(getComputedStyle(element).getPropertyValue(`--palta-checkbox-${mark}`))
	);
