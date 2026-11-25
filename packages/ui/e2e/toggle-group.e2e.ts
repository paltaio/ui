import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { open, pageFits } from './gallery.js';
import { boxes, center, rect, visibleBox, within } from './geometry.js';
import { openForced, still } from './forced-colors.js';
import { hitAt } from './pointer.js';
import { tokenColor } from './tokens.js';

const toolbar = (page: Page, name: string) => page.getByRole('toolbar', { name, exact: true });
/** An item by its label; the count after it is part of the name. */
const item = (group: Locator, label: string) =>
	group.getByRole('button', { name: new RegExp(`^${label}( \\d+)?$`) });

/** The outline of the element, whether it matches :focus-visible, and whether it stays in the track. */
const focusRing = (target: Locator) =>
	target.evaluate((node) => {
		const s = getComputedStyle(node);
		return {
			visible: node.matches(':focus-visible'),
			style: s.outlineStyle,
			width: parseFloat(s.outlineWidth),
			inTrack: (() => {
				const out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
				const item = node.getBoundingClientRect();
				const track = node.parentElement!.getBoundingClientRect();
				return (
					item.left - out >= track.left &&
					item.right + out <= track.right &&
					item.top - out >= track.top &&
					item.bottom + out <= track.bottom
				);
			})()
		};
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/toggle-group');
});

test.describe('keyboard', () => {
	test('the arrows move between items, Space and Enter switch the focused one, inside its ring', async ({
		page
	}) => {
		const events = toolbar(page, 'Event types');
		await item(toolbar(page, 'Log view'), 'Wrap lines').focus();
		await page.keyboard.press('Shift+Tab');
		await expect(item(events, 'Messages')).toBeFocused();

		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		const errors = item(events, 'Errors');
		await expect(errors).toBeFocused();
		await page.keyboard.press('Space');
		await page.keyboard.press('ArrowRight');
		const approvals = item(events, 'Approvals');
		await expect(approvals).toBeFocused();
		await page.keyboard.press('Enter');

		const pressed = { Messages: 'true', 'Tool calls': 'false', Errors: 'false', Approvals: 'true' };
		for (const [label, state] of Object.entries(pressed))
			await expect(item(events, label), label).toHaveAttribute('aria-pressed', state);

		const ring = await focusRing(approvals);
		expect(ring.visible, 'focus-visible').toBe(true);
		expect(ring.style).not.toBe('none');
		expect(ring.width).toBeGreaterThan(0);
		expect(ring.inTrack, 'the ring lies inside the track').toBe(true);
	});
});

test.describe('tooltip', () => {
	test('an icon-only item in a Tooltip opens it on hover, keeps its pressed look, and moves with the arrows', async ({
		page
	}) => {
		const view = toolbar(page, 'Log view');
		const wrap = item(view, 'Wrap lines');
		await wrap.scrollIntoViewIfNeeded();
		await wrap.hover();
		await expect(page.getByRole('tooltip').filter({ hasText: /^Wrap lines$/ })).toBeVisible();
		await expect(wrap).toHaveAttribute('aria-pressed', 'true');
		await waitForAnimations(wrap);
		expect(await wrap.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
			await tokenColor(page, '--palta-color-raised')
		);

		await wrap.click();
		await expect(wrap).toHaveAttribute('aria-pressed', 'false');
		await wrap.click();
		await expect(wrap).toHaveAttribute('aria-pressed', 'true');

		await wrap.focus();
		await page.keyboard.press('ArrowRight');
		await expect(item(view, 'Show timestamps')).toBeFocused();
		await expect(item(view, 'Show timestamps')).toHaveAttribute('aria-pressed', 'false');
		await page.keyboard.press('ArrowLeft');
		await expect(wrap).toBeFocused();
	});
});

test.describe('layout', () => {
	test('each track is as tall as the Button beside it, 28px at sm and 32px at md', async ({
		page
	}) => {
		for (const [size, px] of [
			['sm', 28],
			['md', 32]
		] as const) {
			const track = toolbar(page, `Event types, ${size}`);
			const exportButton = track
				.locator('xpath=..')
				.getByRole('button', { name: 'Export', exact: true });
			expect((await rect(exportButton)).height, `${size} button`).toBe(px);
			expect((await rect(track)).height, `${size} track`).toBe(px);
		}
	});

	test('in a narrow box the items shrink to fit, each cut label keeps a letter and an ellipsis, and the page does not scroll sideways', async ({
		page
	}) => {
		const track = toolbar(page, 'Event types, narrow');
		const box = await rect(track.locator('xpath=..'));
		expect(within(await rect(track), box), 'track inside its box').toBe(true);
		for (const b of await boxes(track.getByRole('button')))
			expect(within(b, box), 'item inside the box').toBe(true);

		const labels = await track.getByRole('button').evaluateAll((items) =>
			items.map((node) => {
				const label = node.querySelector(':scope > span:not([data-slot="toggle-group-item-hit"])');
				if (!label) return null;
				// The narrowest a cut label can be and still show its first letter and an ellipsis.
				const probe = document.createElement('span');
				probe.textContent = `${label.textContent?.charAt(0)}\u2026`;
				probe.style.font = getComputedStyle(label).font;
				probe.style.position = 'absolute';
				probe.style.whiteSpace = 'pre';
				document.body.append(probe);
				const least = probe.getBoundingClientRect().width;
				probe.remove();
				return {
					text: label.textContent,
					cut: label.scrollWidth > label.clientWidth,
					ellipsis: getComputedStyle(label).textOverflow === 'ellipsis',
					room: label.getBoundingClientRect().width >= least
				};
			})
		);
		expect(
			labels.some((label) => label?.cut),
			'a label is cut'
		).toBe(true);
		for (const label of labels) {
			if (!label?.cut) continue;
			expect(label.ellipsis, label.text ?? '').toBe(true);
			expect(label.room, `${label.text} keeps a letter and the ellipsis`).toBe(true);
		}
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('touch', () => {
	test('a tap switches an item', { tag: '@touch' }, async ({ page }) => {
		const toolCalls = item(toolbar(page, 'Event types'), 'Tool calls');
		await toolCalls.scrollIntoViewIfNeeded();
		const c = center(await visibleBox(toolCalls));
		await page.touchscreen.tap(c.x, c.y);
		await expect(toolCalls).toHaveAttribute('aria-pressed', 'true');
	});

	test(
		'a tap 4px above a small track, over a segment, switches that segment',
		{ tag: '@touch' },
		async ({ page }) => {
			const track = toolbar(page, 'Event types');
			const toolCalls = item(track, 'Tool calls');
			await expect(track).toHaveAttribute('data-size', 'sm');
			await expect(toolCalls).toHaveAttribute('aria-pressed', 'false');
			await toolCalls.scrollIntoViewIfNeeded();
			const p = { x: center(await visibleBox(toolCalls)).x, y: (await rect(track)).y - 4 };

			expect(await hitAt(toolCalls, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(toolCalls).toHaveAttribute('aria-pressed', 'true');
		}
	);
});

test('in forced colors an item that is on looks different from when it is off', async ({
	page
}) => {
	await openForced(page, '/toggle-group');
	const toolCalls = item(toolbar(page, 'Event types'), 'Tool calls');
	await toolCalls.scrollIntoViewIfNeeded();
	await expect(toolCalls).toHaveAttribute('aria-pressed', 'false');
	const off = await still(toolCalls);

	await toolCalls.click();
	await expect(toolCalls).toHaveAttribute('aria-pressed', 'true');
	expect((await still(toolCalls)).equals(off), 'on and off are the same pixels').toBe(false);
});
