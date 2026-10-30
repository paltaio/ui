import { expect, onTestFinished, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Roving } from './roving.svelte.js';

test('the arrow keys are left to the page while active() is false', async () => {
	const list = document.createElement('ul');
	list.innerHTML = ['a', 'b', 'c']
		.map((id) => `<li><button type="button" id="${id}" class="target">${id}</button></li>`)
		.join('');
	document.body.append(list);
	let picked = true;
	const roving = new Roving({ row: 'li', target: '.target', active: () => !picked });
	const detach = roving.attach(list);
	const rows = [...list.children].map((row) => roving.register(row as HTMLElement));
	const prevented: boolean[] = [];
	const record = (event: KeyboardEvent) => prevented.push(event.defaultPrevented);
	addEventListener('keydown', record);
	onTestFinished(() => {
		removeEventListener('keydown', record);
		for (const unregister of rows) unregister();
		detach();
		list.remove();
	});
	list.querySelector<HTMLElement>('#a')?.focus();

	await userEvent.keyboard('{ArrowDown}');
	expect(document.activeElement?.id).toBe('a');
	expect(prevented).toEqual([false]);

	picked = false;
	await userEvent.keyboard('{ArrowDown}');
	expect(document.activeElement?.id).toBe('b');
	expect(prevented).toEqual([false, true]);
});
