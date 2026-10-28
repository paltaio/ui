import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { brightnessAlong, grown, reachOf } from './paint.js';

/** Checks that each control paints its edge inside its border box: no wider or taller than it. */
async function expectEdgesInside(page: Page, controls: Record<string, Locator>) {
	await page.mouse.move(0, 0);
	for (const [name, control] of Object.entries(controls)) {
		expect(grown(await reachOf(control)), `${name} paints past its box`).toBe('');
	}
}

const button = (scope: Page | Locator, name: string) =>
	scope.getByRole('button', { name, exact: true });

test('in the filter panel, Reset and Apply paint the height of their boxes', async ({ page }) => {
	await open(page, '/popover');
	await button(page, 'Filters').click();
	const panel = page.getByRole('dialog', { name: 'Filter hosts' });
	await expect(panel).toBeVisible();
	await expectEdgesInside(page, {
		'Reset, a soft button': button(panel, 'Reset'),
		'Apply, a primary button': button(panel, 'Apply')
	});
});

test('in the sign-in form, the Email input paints inside its box', async ({ page }) => {
	await open(page, '/field');
	const form = example(page, 'Validation on blur and submit');
	await expectEdgesInside(page, {
		'the Email input': form.locator('[data-slot="input"]').first()
	});
});

test('a slot of a read-only code paints inside its box', async ({ page }) => {
	await open(page, '/code-input');
	const readOnly = example(page, 'States').locator('[data-slot="code-input"]').nth(1);
	await expectEdgesInside(page, {
		'a slot of the read-only code': readOnly.locator('[data-slot="code-input-slot"]').first()
	});
});

test('segmented tracks paint their boxes', async ({ page }) => {
	await open(page, '/toggle-group');
	await expectEdgesInside(page, {
		'the ToggleGroup track': page.getByRole('toolbar', { name: 'Event types, md', exact: true })
	});

	await open(page, '/tabs');
	const deployment = page.getByRole('tablist', { name: 'Deployment', exact: true });
	await expectEdgesInside(page, {
		'the segmented Tabs list': page.getByRole('tablist', { name: 'Range, md', exact: true }),
		'the glide Tabs track': page.locator('.palta-tabs-track').filter({ has: deployment })
	});
});

test('a message bubble paints its edge inside its box', async ({ page }) => {
	await open(page, '/message');
	const bubble = page
		.locator('.palta-message[data-variant="bubble"]')
		.first()
		.locator('[data-slot="message-body"]');
	await expectEdgesInside(page, { 'the bubble': bubble });
});

test('an uploading Attachment keeps an even bottom edge, with its progress track above it', async ({
	page
}) => {
	await open(page, '/attachments');
	const attachment = example(page, 'States')
		.locator('[data-slot="attachment"]')
		.filter({ hasText: 'backup.tar.gz' });
	await attachment.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	await waitForAnimations(attachment);
	const box = await rect(attachment);
	const radius = await attachment.evaluate((el) =>
		parseFloat(getComputedStyle(el).borderBottomLeftRadius)
	);
	const bottom = box.y + box.height;
	// The straight part of the bottom edge, a pixel clear of the corners.
	const { values: edge } = await brightnessAlong(
		page,
		{ x: box.x + radius + 1, y: bottom - 1 },
		{ x: box.x + box.width - radius - 1, y: bottom - 1 }
	);
	expect(
		Math.max(...edge) - Math.min(...edge),
		`the bottom edge row varies along its length: ${edge.join(' ')}`
	).toBeLessThanOrEqual(3);

	const middle = box.x + box.width / 2;
	const at = async (y: number) =>
		(await brightnessAlong(page, { x: middle, y }, { x: middle + 1, y })).values[0];
	const track = await at(bottom - 2);
	const fill = await at(bottom - 6);
	expect(Math.abs(track - fill), 'the row above the edge shows the track').toBeGreaterThan(3);
});
