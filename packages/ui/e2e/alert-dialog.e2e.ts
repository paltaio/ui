import { expect, test, type Page } from '@playwright/test';
import { running, waitForStillPage } from './animation.js';
import { open } from './gallery.js';
import { visibleBox } from './geometry.js';
import { expectStill } from './overlay.js';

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
	test('it opens as an alert dialog, named and described, with focus on Cancel', async ({
		page
	}) => {
		const dialog = await ask(page, 'nightly-0412');
		await expect(dialog).toHaveAccessibleDescription(
			'The snapshot and its 3 incremental backups are removed. Hosts keep running.'
		);
		await expect(dialog.getByRole('button', { name: 'Keep snapshot' })).toBeFocused();
	});

	test('Enter right after it opens keeps the snapshot and returns focus', async ({ page }) => {
		const dialog = await ask(page, 'nightly-0412');
		await page.keyboard.press('Enter');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete nightly-0412')).toBeFocused();
		await expect(snapshots(page).getByRole('listitem')).toHaveCount(3);
	});

	test('Escape closes it, keeps the snapshot, and returns focus', async ({ page }) => {
		const dialog = await ask(page, 'nightly-0411');
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Delete nightly-0411')).toBeFocused();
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

	test('Tab and Shift+Tab reach both buttons, never the page, and come back to Cancel', async ({
		page
	}) => {
		const dialog = await ask(page, 'nightly-0412');
		const keep = dialog.getByRole('button', { name: 'Keep snapshot' });
		for (const key of ['Tab', 'Shift+Tab']) {
			const seen = new Set<string>();
			let returned = false;
			for (let i = 0; i < 5; i++) {
				await page.keyboard.press(key);
				const place = await page.evaluate(() => {
					const active = document.activeElement;
					if (!active || active === document.body) return 'none';
					if (!active.closest('[role="alertdialog"]'))
						return `page: ${active.outerHTML.slice(0, 80)}`;
					return active.tagName === 'BUTTON' ? (active.textContent ?? '').trim() : 'dialog';
				});
				expect(place, `${key} ${i + 1}`).not.toMatch(/^page/);
				seen.add(place);
				if (i > 0 && (await keep.evaluate((el) => el === document.activeElement))) returned = true;
			}
			expect([...seen].filter((s) => s === 'Delete' || s === 'Keep snapshot').sort()).toEqual([
				'Delete',
				'Keep snapshot'
			]);
			expect(returned, `${key} comes back to Cancel`).toBe(true);
		}
		await expect(dialog).toBeVisible();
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

	test('under reduced motion it opens and closes at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const dialog = await ask(page, 'nightly-0412');
		expect(await running(dialog)).toBe(0);
		expect(await dialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		await dialog.getByRole('button', { name: 'Keep snapshot' }).click();
		await expect(dialog).toHaveCount(0);
	});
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
		await expect(error).toHaveText('The hosts did not confirm. No snapshot was deleted.');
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
});
