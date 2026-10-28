import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { focus } from '../components/shared.test.utils.js';
import BindingHarness from './BindingHarness.test.svelte';
import DuplicateHarness from './DuplicateHarness.test.svelte';
import FrameHarness from './FrameHarness.test.svelte';
import { send, warnings } from './hotkeys.test.utils.js';

test('a flag on window from another copy of the library warns at the first registration', async () => {
	Reflect.set(window, Symbol.for('palta.hotkeys'), true);
	onTestFinished(() => {
		Reflect.deleteProperty(window, Symbol.for('palta.hotkeys'));
	});
	const warned = warnings();

	await render(BindingHarness, { shortcut: send, hotkeys: { platform: 'other' } });
	await tick();
	expect(warned()).toHaveLength(1);
});

test('an id bound with other keys after its first binding unmounted does not warn, and bound twice at once does', async () => {
	const warned = warnings();
	const about = () => warned().filter((text) => text.includes('reused'));
	const { rerender } = await render(DuplicateHarness, { id: 'reused', first: true });
	await tick();
	await rerender({ first: false });
	await rerender({ second: true });
	await tick();
	expect(about()).toEqual([]);

	await rerender({ first: true });
	await tick();
	expect(about()).toHaveLength(1);
});

test('a scope on an element of another document warns and never fires', async () => {
	const warned = warnings();
	const onFire = vi.fn();
	await render(FrameHarness, { onFire });
	await tick();
	expect(warned().filter((text) => text.includes('another document'))).toHaveLength(1);
	expect(warned()).toHaveLength(1);

	focus(page.getByRole('button', { name: 'Outside' }));
	await userEvent.keyboard('`');
	expect(onFire.mock.calls).toEqual([['main']]);
});
