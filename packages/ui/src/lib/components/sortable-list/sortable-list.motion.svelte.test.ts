import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SortableListHarness from './SortableListHarness.test.svelte';
import { focusHandle, list } from './sortable-list.test.utils.js';

test('a key move slides the rows that moved into their new places', async () => {
	await render(SortableListHarness, { time: '10s' });
	focusHandle('Alpha');

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowDown}');
	const animations = list()
		.element()
		.getAnimations({ subtree: true })
		.filter((animation) => !(animation instanceof CSSTransition));
	expect(animations).toHaveLength(2);
	for (const animation of animations) animation.finish();
});
