import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	iconStatusDangerFill,
	iconStatusInfoFill,
	iconStatusNeutral,
	iconStatusProgressFill,
	iconStatusSuccessFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';
import { markup } from '../shared.test.utils.js';
import StatusBadge from './StatusBadge.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

test('a status badge takes the tone and the glyph of its status', async () => {
	const glyphs: [BadgeTone, IconData][] = [
		['neutral', iconStatusNeutral],
		['success', iconStatusSuccessFill],
		['progress', iconStatusProgressFill],
		['info', iconStatusInfoFill],
		['warning', iconStatusWarningFill],
		['danger', iconStatusDangerFill],
		['disabled', iconStatusNeutral]
	];
	for (const [status, glyph] of glyphs) {
		const { unmount } = await render(StatusBadge, { status, children: text(status) });
		const badge = page.getByText(status, { exact: true }).element().parentElement!;

		expect(badge.dataset.tone).toBe(status);
		expect(badge.querySelector('svg')?.innerHTML, status).toBe(markup(glyph));
		await unmount();
	}
});
