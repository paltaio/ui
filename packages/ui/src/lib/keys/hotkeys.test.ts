import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import ServerHarness from './ServerHarness.test.svelte';
import { defineHotkey } from './shortcut.js';

const search = defineHotkey({ id: 'search', keys: 'mod+shift+k' });
/** The server render of the harness, without the comments that mark its blocks. */
const renderHtml = () =>
	render(ServerHarness, { props: { shortcut: search } }).body.replace(/<!--.*?-->/g, '');
const capsIn = (html: string) =>
	[...html.matchAll(/<kbd[^>]*data-slot="kbd-key"[^>]*>([^<]*)<\/kbd>/g)].map(([, text]) =>
		text.trim()
	);

test('the server renders scopes, bindings and Kbd with no window, document or navigator', () => {
	expect(typeof window).toBe('undefined');
	expect(typeof document).toBe('undefined');

	const body = renderHtml();
	expect(capsIn(body)).toEqual(['Ctrl', 'Shift', 'K']);
	expect(body).toContain('Control+Shift+K Meta+Shift+K');
});
