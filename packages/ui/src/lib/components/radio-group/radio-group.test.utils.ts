import { page } from 'vitest/browser';

export const radio = (name: string) => page.getByRole('radio', { name, exact: true });
export const input = (name: string) => radio(name).element() as HTMLInputElement;

/** The dot transitions running on a radio. */
export const dot = (element: Element) =>
	element
		.getAnimations()
		.filter(
			(animation) =>
				animation instanceof CSSTransition && animation.transitionProperty === 'background-size'
		);
