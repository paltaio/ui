import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { ToastQueue } from './queue.svelte.js';
import Toaster from './Toaster.svelte';

test('on the server a queue adds nothing', () => {
	const queue = new ToastQueue();
	queue.add('Renamed');
	expect(queue.toasts).toEqual([]);
});

test('the server renders no region', () => {
	const { body } = render(Toaster);
	expect(body).not.toContain('data-slot="toaster"');
});
