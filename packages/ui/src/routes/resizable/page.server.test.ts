import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import Page from './+page.svelte';
import { load } from './+page.server.js';
import { hostsCookie } from './cookie.js';

type Event = Parameters<typeof load>[0];

test('the saved size comes from its cookie and is in the server render', async () => {
	const cookies = { get: (name: string) => (name === hostsCookie ? '31' : undefined) };
	const data = await load({ cookies } as unknown as Event);
	expect(data).toEqual({ hostsSize: 31 });
	const empty = await load({ cookies: { get: () => undefined } } as unknown as Event);
	expect(empty).toEqual({ hostsSize: undefined });

	const { body } = render(Page, {
		props: { data: { hostsSize: 31 }, params: {}, form: undefined }
	});
	expect(body).toContain('flex: 0 1 31%');
	expect(body).toContain('Saved width: 31%');
});
