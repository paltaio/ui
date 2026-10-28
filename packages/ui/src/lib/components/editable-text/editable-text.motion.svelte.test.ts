import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { settle } from '../style.test.utils.js';
import {
	field,
	height,
	lineHeight,
	preview,
	root,
	trigger,
	two
} from './editable-text.test.utils.js';
import Harness from './EditableTextHarness.test.svelte';

/** The running transition of the text's bottom padding, which adds the line. */
function lineTransition() {
	return root()
		.getAnimations({ subtree: true })
		.find(
			(animation): animation is CSSTransition =>
				animation instanceof CSSTransition &&
				(animation.effect as KeyframeEffect | null)?.target === preview() &&
				['padding-block-end', 'padding-bottom'].includes(animation.transitionProperty)
		);
}

test('the line a multiline field adds animates in and back out', async () => {
	await render(Harness, { multiline: true, value: two, panelDuration: '2000ms' });
	const start = height(root());

	await userEvent.click(trigger());
	await expect.element(field()).toHaveFocus();
	const entry = lineTransition();
	expect(entry?.playState).toBe('running');
	// Halfway in, so the line has a way to go back.
	if (entry) entry.currentTime = 1000;

	// A click that does not wait for the moving trigger to come to rest.
	(trigger().element() as HTMLElement).click();
	await expect.element(field()).not.toBeInTheDocument();
	expect(lineTransition()?.playState).toBe('running');
	await settle(root());
	expect(Math.abs(height(root()) - start)).toBeLessThanOrEqual(0.5);
});

/** The running transitions of the box's fill, edge and focus ring. */
function chromeTransitions() {
	return root()
		.getAnimations()
		.filter(
			(animation): animation is CSSTransition =>
				animation instanceof CSSTransition && animation.playState === 'running'
		)
		.map((animation) => animation.transitionProperty)
		.filter((property) =>
			['background-color', 'border-top-color', 'box-shadow', 'outline-color'].includes(property)
		)
		.sort();
}

test('the fill, edge and focus ring fade in and back out', async () => {
	await render(Harness, { panelDuration: '2000ms' });
	const chrome = ['background-color', 'border-top-color', 'box-shadow', 'outline-color'];

	await userEvent.click(trigger());
	await expect.element(field()).toHaveFocus();
	expect(chromeTransitions()).toEqual(chrome);
	for (const animation of root().getAnimations({ subtree: true })) animation.finish();

	await userEvent.click(trigger());
	await expect.element(field()).not.toBeInTheDocument();
	expect(chromeTransitions()).toEqual(chrome);
});

test('toggled quickly, the box comes to rest at its size for the last state', async () => {
	for (const multiline of [false, true]) {
		const { unmount } = await render(Harness, {
			multiline,
			value: multiline ? two : 'web-01',
			panelDuration: '300ms'
		});
		const start = root().getBoundingClientRect();
		const line = multiline ? lineHeight(preview()) : 0;

		// Clicks that do not wait for the moving trigger to come to rest, each after the update.
		for (let click = 1; click <= 5; click++) {
			(trigger().element() as HTMLElement).click();
			await expect.poll(() => root().dataset.state).toBe(click % 2 ? 'editing' : 'view');
		}
		await expect.element(field()).toHaveFocus();
		await settle(root());

		const end = root().getBoundingClientRect();
		expect(root().dataset.state).toBe('editing');
		expect(Math.abs(end.width - start.width)).toBeLessThanOrEqual(0.5);
		expect(Math.abs(end.height - (start.height + line))).toBeLessThanOrEqual(0.5);
		await unmount();
	}
});
