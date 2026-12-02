import { expect, test, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { open } from './gallery.js';
import { visibleBox } from './geometry.js';
import { expectHeldInEveryFrame, recordPress } from './motion.js';
import { expectHeldUnderPress, expectStill } from './overlay.js';

/** Page buttons are found while a dialog makes the page inert. */
const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

const snapshots = (page: Page) =>
	page.getByRole('list', { name: 'Snapshots', includeHidden: true });

async function ask(page: Page, snapshot: string) {
	await button(page, `Delete ${snapshot}`).click();
	const dialog = page.getByRole('alertdialog', { name: `Delete ${snapshot}?` });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/alert-dialog');
});

test.describe('delete confirmation', () => {
	test('Enter right after it opens keeps the snapshot and returns focus', async ({ page }) => {
		const dialog = await ask(page, 'nightly-0412');
		await page.keyboard.press('Enter');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete nightly-0412')).toBeFocused();
		await expect(snapshots(page).getByRole('listitem')).toHaveCount(3);
	});

	test('a press on the backdrop leaves it open', async ({ page }) => {
		const dialog = await ask(page, 'nightly-0412');
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await page.mouse.click(10, 400);
		await waitForStillPage(page);
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('data-state', 'open');
	});

	test('Delete removes the row and moves focus to the next row, then the previous, then the list', async ({
		page
	}) => {
		let dialog = await ask(page, 'nightly-0411');
		await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(snapshots(page).getByText('nightly-0411')).toHaveCount(0);
		await expect(button(page, 'Delete weekly-14')).toBeFocused();

		dialog = await ask(page, 'weekly-14');
		await page.keyboard.press('Tab');
		await expect(dialog.getByRole('button', { name: 'Delete', exact: true })).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete nightly-0412')).toBeFocused();

		dialog = await ask(page, 'nightly-0412');
		await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(snapshots(page)).toBeFocused();
		await expect(snapshots(page)).toContainText('No snapshots left.');
	});

	test(
		'opening it leaves the page in place, and at rest it stays still',
		{ tag: '@motion' },
		async ({ page }) => {
			const list = snapshots(page);
			const before = await visibleBox(list);
			const dialog = await ask(page, 'nightly-0412');
			await waitForStillPage(page);
			expect(await visibleBox(list)).toEqual(before);
			await expectStill(dialog);
		}
	);
});

test.describe('action that waits', () => {
	const failToggle = (page: Page) =>
		page.getByRole('checkbox', { name: 'Fail the request', includeHidden: true });

	async function openWait(page: Page) {
		const trigger = button(page, 'Delete all snapshots');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await trigger.focus();
		await page.keyboard.press('Enter');
		const dialog = page.getByRole('alertdialog', { name: 'Delete all snapshots?' });
		await expect(dialog).toBeVisible();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
		return dialog;
	}

	test('Enter on the trigger opens it; the dialog stays open while the action runs, then closes', async ({
		page
	}) => {
		const dialog = await openWait(page);
		const cancel = dialog.getByRole('button', { name: 'Cancel' });
		await dialog.getByRole('button', { name: 'Delete all' }).click();
		await expect(cancel).toBeDisabled();
		await page.keyboard.press('Escape');
		await expect(dialog).toBeVisible();
		await expect(cancel).toBeDisabled();
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete all snapshots')).toBeFocused();
	});

	const failure = 'The hosts did not confirm. No snapshot was deleted.';

	test('a failed action shows its error in the dialog, which stays open and can try again', async ({
		page
	}) => {
		await failToggle(page).check();
		const dialog = await openWait(page);
		const cancel = dialog.getByRole('button', { name: 'Cancel' });
		const action = dialog.getByRole('button', { name: 'Delete all' });
		await action.click();
		await expect(cancel).toBeDisabled();
		const error = dialog.getByRole('alert');
		await expect(error).toHaveText(failure);
		await expect(cancel).toBeEnabled();
		await expect(dialog).toBeVisible();

		await action.click();
		await expect(cancel).toBeDisabled();
		await expect(error).toHaveCount(0);
		await expect(dialog.getByRole('alert')).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete all snapshots')).toBeFocused();
	});

	for (const [width, height] of [
		[1440, 900],
		[390, 844]
	] as const) {
		test(`at ${width}x${height} the error keeps Delete all and the bottom edge under the pointer, and the top moves up`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height });
			await failToggle(page).check();
			const dialog = await openWait(page);
			await waitForStillPage(page);
			const action = dialog.getByRole('button', { name: 'Delete all' });
			const { before, after } = await expectHeldUnderPress(action, dialog, 'bottom', () =>
				expect(dialog.getByRole('alert')).toHaveText(failure)
			);
			expect(after.height - before.height, 'the error made the dialog taller').toBeGreaterThan(5);
		});
	}

	test('pressed again, the error goes while the action runs: the top moves down, the bottom edge and Delete all stay', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await failToggle(page).check();
		const dialog = await openWait(page);
		const action = dialog.getByRole('button', { name: 'Delete all' });
		const error = dialog.getByRole('alert');
		await action.click();
		await expect(error).toHaveText(failure);
		await waitForStillPage(page);
		const { before, after } = await expectHeldUnderPress(action, dialog, 'bottom', () =>
			expect(error).toHaveCount(0)
		);
		await expect(dialog.getByRole('button', { name: 'Cancel' }), 'the action runs').toBeDisabled();
		expect(before.height - after.height, 'the dialog got shorter').toBeGreaterThan(5);
	});

	test(
		'a failed action moves neither Delete all nor the bottom edge in any frame',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await failToggle(page).check();
			const dialog = await openWait(page);
			await waitForStillPage(page);
			const frames = await recordPress(dialog.getByRole('button', { name: 'Delete all' }), () =>
				expect(dialog.getByRole('alert')).toHaveText(failure)
			);
			expectHeldInEveryFrame(frames, 'bottom');
		}
	);
});
