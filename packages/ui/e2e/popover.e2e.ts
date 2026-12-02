import { expect, test, type Locator, type Page } from '@playwright/test';
import { stretchDurations, waitForStillPage } from './animation.js';
import { example, open } from './gallery.js';
import { rect, visibleBox, within } from './geometry.js';
import { click, expectHeldInEveryFrame, expectTurnaround, press, recordPress } from './motion.js';
import {
	addScrollRoom,
	bringNear,
	button,
	expectHeldUnderPress,
	expectInViewport,
	expectPlaced,
	expectStill,
	openDialog,
	sideWithRoom,
	spin
} from './overlay.js';

const openFilters = (page: Page) => openDialog(page, 'Filters', 'Filter hosts');

const sideOf = (panel: Locator) => panel.getAttribute('data-side');

test.beforeEach(async ({ page }) => {
	await open(page, '/popover');
});

test.describe('filter panel', () => {
	test('Enter and Space on the trigger open and close it; Shift+Tab from the first field goes back to the trigger', async ({
		page
	}) => {
		const trigger = button(page, 'Filters');
		const panel = page.getByRole('dialog', { name: 'Filter hosts' });
		for (const key of ['Enter', ' ']) {
			await trigger.focus();
			await page.keyboard.press(key);
			await expect(panel).toBeVisible();
			await expect(panel.getByRole('checkbox', { name: 'Running' })).toBeFocused();
			await page.keyboard.press('Shift+Tab');
			await expect(trigger).toBeFocused();
			await expect(panel).toBeVisible();
			await page.keyboard.press(key);
			await expect(panel).toHaveCount(0);
			await expect(trigger).toBeFocused();
		}
	});

	test('Apply filters the list, closes it, and returns focus to the trigger', async ({ page }) => {
		const panel = await openFilters(page);
		await panel.getByRole('checkbox', { name: 'Stopped' }).click();
		await panel.getByRole('button', { name: 'Apply' }).click();
		await expect(panel).toHaveCount(0);
		await expect(example(page, 'Filter panel').getByRole('status')).toHaveText('4 of 6 hosts');
		await expect(button(page, 'Filters')).toBeFocused();
	});

	test('what was typed inside resets when it opens again', async ({ page }) => {
		let panel = await openFilters(page);
		await panel.getByRole('checkbox', { name: 'Running' }).click();
		await expect(panel.getByRole('checkbox', { name: 'Running' })).not.toBeChecked();
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		panel = await openFilters(page);
		await expect(panel.getByRole('checkbox', { name: 'Running' })).toBeChecked();
	});

	test(
		'at rest it stays still, and opening it leaves the page in place',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = button(page, 'Filters');
			const before = await visibleBox(trigger);
			const panel = await openFilters(page);
			await waitForStillPage(page);
			await expectStill(panel);
			expect(await visibleBox(trigger)).toEqual(before);
		}
	);

	test(
		'opening it again while it closes turns the same panel around from where it got',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const panel = await openFilters(page);
			await waitForStillPage(page);
			await expectTurnaround(
				page.locator('[data-slot="popover-content"]'),
				() => press(page, 'Escape'),
				() => click(button(page, 'Filters'))
			);
			await expect(panel.getByRole('checkbox', { name: 'Running' })).toBeFocused();
		}
	);

	test('an endless animation inside does not keep it open', async ({ page }) => {
		const panel = await openFilters(page);
		await waitForStillPage(page);
		await spin(panel);
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-slot="popover-content"]')).toBeHidden();
		await expect(button(page, 'Filters')).toBeFocused();
	});
});

test.describe('detail card', () => {
	test('with nothing focusable inside, the panel takes focus; it is named and described', async ({
		page
	}) => {
		const trigger = button(page, 'Details of run 4812');
		const panel = await openDialog(page, 'Details of run 4812', 'Run 4812');
		await expect(panel).toBeFocused();
		await expect(panel).toHaveAccessibleDescription('Nightly backup, started today at 02:00:14.');
		await waitForStillPage(page);
		const t = await visibleBox(trigger);
		const p = await visibleBox(panel);
		const side = await sideWithRoom(page, t, p, 'bottom', 4);
		expect(await sideOf(panel)).toBe(side);
		expect(await panel.getAttribute('data-align')).toBe('end');
		expectPlaced(p, t, side, 4, 'end');
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(trigger).toBeFocused();
	});
});

test.describe('inline rename', () => {
	test('Save renames, closes, and returns focus to the trigger', async ({ page }) => {
		const panel = await openDialog(page, 'Rename web-01', 'Rename web-01');
		await page.keyboard.type('web-09');
		await page.keyboard.press('Enter');
		await expect(panel).toHaveCount(0);
		await expect(page.getByText('web-09', { exact: true })).toBeVisible();
		await expect(button(page, 'Rename web-09')).toBeFocused();
	});
});

test.describe('placement', () => {
	for (const side of ['top', 'right', 'bottom', 'left'] as const) {
		test(
			`the ${side} panel sits on its side, 4px away, aligned to the start, inside the viewport`,
			{ tag: '@motion' },
			async ({ page }) => {
				const name = side[0].toUpperCase() + side.slice(1);
				const trigger = button(page, name);
				const panel = await openDialog(page, name, 'Placement');
				await waitForStillPage(page);
				const t = await visibleBox(trigger);
				const p = await visibleBox(panel);
				const expected = await sideWithRoom(page, t, p, side, 4);
				expect(await sideOf(panel)).toBe(expected);
				expectPlaced(p, t, expected, 4, 'start');
				await expectInViewport(page, p, 8);
				await expectStill(panel);
			}
		);
	}

	test('a panel with no room on its side flips to the other', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 300 });
		await addScrollRoom(page);
		const top = button(page, 'Top');
		await bringNear(page, top, 'top', 20);
		let panel = await openDialog(page, 'Top', 'Placement');
		await waitForStillPage(page);
		expect(await sideWithRoom(page, await visibleBox(top), await visibleBox(panel), 'top', 4)).toBe(
			'bottom'
		);
		expect(await sideOf(panel)).toBe('bottom');
		expectPlaced(await visibleBox(panel), await visibleBox(top), 'bottom', 4);
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);

		const bottom = button(page, 'Bottom');
		await bringNear(page, bottom, 'bottom', 20);
		panel = await openDialog(page, 'Bottom', 'Placement');
		await waitForStillPage(page);
		expect(
			await sideWithRoom(page, await visibleBox(bottom), await visibleBox(panel), 'bottom', 4)
		).toBe('top');
		expect(await sideOf(panel)).toBe('top');
		expectPlaced(await visibleBox(panel), await visibleBox(bottom), 'top', 4);
	});

	test('in a narrow viewport every panel stays 8px inside it', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 700 });
		const cases = [
			['Filters', 'Filter hosts'],
			['Details of run 4812', 'Run 4812'],
			['Rename web-01', 'Rename web-01'],
			['Right', 'Placement'],
			['Left', 'Placement']
		];
		for (const [trigger, name] of cases) {
			await button(page, trigger).scrollIntoViewIfNeeded();
			const panel = await openDialog(page, trigger, name);
			await waitForStillPage(page);
			const p = await visibleBox(panel);
			await expectInViewport(page, p, 8);
			expect(p.width, trigger).toBeLessThanOrEqual(336);
			await page.keyboard.press('Escape');
			await expect(panel).toHaveCount(0);
		}
	});
});

test.describe('inside a dialog', () => {
	async function openSchedule(page: Page) {
		await button(page, 'Backup settings').click();
		const dialog = page.getByRole('dialog', { name: 'Backup settings' });
		await expect(dialog).toBeVisible();
		await dialog.getByRole('button', { name: 'Change' }).click();
		const panel = dialog.getByRole('dialog', { name: 'Schedule' });
		await expect(panel).toBeVisible();
		return { dialog, panel };
	}

	test('with a Select open in it, Escape closes the list, then the popover, then the dialog', async ({
		page
	}) => {
		const { dialog, panel } = await openSchedule(page);
		await panel.getByRole('combobox', { name: 'Repeat' }).click();
		const list = page.getByRole('listbox');
		await expect(list).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(list).toHaveCount(0);
		await expect(panel).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(dialog).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
	});

	test('Apply in it changes the schedule, and the dialog stays open', async ({ page }) => {
		const { dialog, panel } = await openSchedule(page);
		await panel.getByRole('combobox', { name: 'Start at' }).click();
		await page.getByRole('option', { name: '04:00' }).click();
		await expect(panel).toBeVisible();
		await panel.getByRole('button', { name: 'Apply' }).click();
		await expect(panel).toHaveCount(0);
		await expect(dialog.getByText('Every day at 04:00')).toBeVisible();
		await expect(dialog.getByRole('button', { name: 'Change' })).toBeFocused();
	});
});

test.describe('confirm an action', () => {
	type Host = 'web-01' | 'db-01';
	const failure = 'The host did not respond. Nothing was restarted.';
	const section = (page: Page) => example(page, 'Confirm an action');
	/** The Restart button of a host's row: web-01 is the first row, db-01 the second. */
	const trigger = (page: Page, host: Host) =>
		section(page)
			.getByRole('button', { name: /^Restart/ })
			.nth(host === 'web-01' ? 0 : 1);
	const panelOf = (page: Page, host: Host) =>
		page.getByRole('dialog', { name: `Restart ${host}?` });

	/**
	 * Checks Fail the request, scrolls the host's trigger `y` pixels from the top of the viewport and
	 * opens its popover with a click.
	 */
	async function openAt(page: Page, host: Host, y: number) {
		await section(page).getByRole('checkbox', { name: 'Fail the request' }).check();
		await bringNear(page, trigger(page, host), 'top', y);
		await expect
			.poll(async () => Math.abs((await rect(trigger(page, host))).y - y), {
				message: `the trigger scrolled to ${y}px from the top`
			})
			.toBeLessThanOrEqual(1);
		await trigger(page, host).click();
		const panel = panelOf(page, host);
		await expect(panel).toBeVisible();
		await waitForStillPage(page);
		return {
			panel,
			restart: panel.getByRole('button', { name: 'Restart', exact: true }),
			note: panel.getByRole('alert')
		};
	}

	const bottom = (box: { y: number; height: number }) => box.y + box.height;

	for (const [width, height] of [
		[1440, 900],
		[390, 844]
	] as const) {
		test(`at ${width}x${height}, below its trigger, the error keeps Restart and the top edge under the pointer and shows below Restart`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height });
			await addScrollRoom(page);
			const { panel, restart, note } = await openAt(page, 'web-01', 200);
			await expect(panel).toHaveAttribute('data-side', 'bottom');
			await expectHeldUnderPress(restart, panel, 'top', () => expect(note).toHaveText(failure));
			expect((await rect(note)).y, 'the note under Restart').toBeGreaterThanOrEqual(
				bottom(await rect(restart)) - 0.5
			);
		});

		test(`at ${width}x${height}, above its trigger, the error keeps Restart and the bottom edge under the pointer and shows above Restart`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height });
			await addScrollRoom(page);
			const { panel, restart, note } = await openAt(page, 'db-01', height - 150);
			await expect(panel).toHaveAttribute('data-side', 'top');
			await expectHeldUnderPress(restart, panel, 'bottom', () => expect(note).toHaveText(failure));
			expect(bottom(await rect(note)), 'the note over Restart').toBeLessThanOrEqual(
				(await rect(restart)).y + 0.5
			);
		});
	}

	test('above its trigger with room for the panel but not for the error, it keeps its side, its bottom edge and Restart, and scrolls under its footer', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await addScrollRoom(page);
		const first = await openAt(page, 'db-01', 500);
		const opened = await rect(first.panel);
		const offset = (await rect(trigger(page, 'db-01'))).y - bottom(opened);
		await page.keyboard.press('Escape');
		await expect(first.panel).toHaveCount(0);

		// The room above is the panel's height, its distance from the trigger and the 8px kept from
		// the viewport's edge, and 10px more, which the error outgrows.
		const { panel, restart, note } = await openAt(page, 'db-01', opened.height + offset + 8 + 10);
		await expect(panel).toHaveAttribute('data-side', 'top');
		await expectHeldUnderPress(restart, panel, 'bottom', () => expect(note).toHaveText(failure));
		await expect(panel).toHaveAttribute('data-side', 'top');
		expect(
			await panel.evaluate((el) => el.scrollHeight - el.clientHeight),
			'the panel scrolls'
		).toBeGreaterThan(0);
		const footer = panel.locator('[data-slot="popover-footer"]');
		expect(within(await rect(footer), await rect(panel)), 'the footer inside the panel').toBe(true);
	});

	test('opened below its trigger for lack of room above, the error keeps Restart under the pointer and shows below it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await addScrollRoom(page);
		const { panel, restart, note } = await openAt(page, 'db-01', 40);
		await expect(panel).toHaveAttribute('data-side', 'bottom');
		await expectHeldUnderPress(restart, panel, 'top', () => expect(note).toHaveText(failure));
		await expect(panel).toHaveAttribute('data-side', 'bottom');
		expect((await rect(note)).y, 'the note under Restart').toBeGreaterThanOrEqual(
			bottom(await rect(restart)) - 0.5
		);
	});

	test(
		'the error moves neither Restart nor the held edge in any frame, below and above the trigger',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await addScrollRoom(page);
			const rows = [
				['web-01', 200, 'bottom', 'top'],
				['db-01', 750, 'top', 'bottom']
			] as const;
			for (const [host, y, side, edge] of rows) {
				const { panel, restart, note } = await openAt(page, host, y);
				await expect(panel).toHaveAttribute('data-side', side);
				const frames = await recordPress(restart, () => expect(note).toHaveText(failure));
				expectHeldInEveryFrame(frames, edge);
				await page.keyboard.press('Escape');
				await expect(panel).toHaveCount(0);
			}
		}
	);
});
