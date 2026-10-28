import { expect, onTestFinished, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ScopesHarness from './ScopesHarness.test.svelte';

/** The keydown listeners added to and removed from the target from now until the test ends. */
function keydownListeners(target: EventTarget) {
	const add = vi.spyOn(target, 'addEventListener');
	const remove = vi.spyOn(target, 'removeEventListener');
	onTestFinished(() => {
		add.mockRestore();
		remove.mockRestore();
	});
	const keydown = (spy: typeof add) =>
		spy.mock.calls.filter(([type]) => type === 'keydown').map(([, listener]) => listener);
	return { added: () => keydown(add), removed: () => keydown(remove) };
}

test('bindings in several scopes share one keydown listener on window, removed with the last of them', async () => {
	const onWindow = keydownListeners(window);

	const { unmount } = await render(ScopesHarness);
	expect(onWindow.added()).toHaveLength(1);
	expect(onWindow.removed()).toEqual([]);

	unmount();
	expect(onWindow.removed()).toEqual(onWindow.added());
});
