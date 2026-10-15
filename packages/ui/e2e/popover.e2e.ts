import { expect, test, type Locator, type Page } from '@playwright/test';
import { running, stretchDurations, waitForStillPage } from './animation.js';
import { open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import { click, expectFadeOut, expectTurnaround, press, record, shown } from './motion.js';
import {
	attachedWhileScrolling,
	bringNear,
	expectAttached,
	expectInViewport,
	expectPlaced,
	expectPressThrough,
	expectStill,
	sideWithRoom,
	spin
} from './overlay.js';

/** Page buttons are found while a dialog makes the page inert. */
const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

async function openPanel(page: Page, trigger: string, name: string) {
	await button(page, trigger).click();
	const panel = page.getByRole('dialog', { name });
	await expect(panel).toBeVisible();
	return panel;
}

const openFilters = (page: Page) => openPanel(page, 'Filters', 'Filter hosts');

const sideOf = (panel: Locator) => panel.getAttribute('data-side');

test.beforeEach(async ({ page }) => {
	await open(page, '/popover');
});

test.describe('filter panel', () => {
	test('a click opens it below the trigger, wired to it, with focus on the first field', async ({
		page
	}) => {
		const trigger = button(page, 'Filters');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		const panel = await openFilters(page);
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute('aria-controls', (await panel.getAttribute('id')) ?? '');
		await expect(panel.getByRole('checkbox', { name: 'Running' })).toBeFocused();
		await waitForStillPage(page);
		expect(await sideOf(panel)).toBe('bottom');
		expectPlaced(await visibleBox(panel), await visibleBox(trigger), 'bottom', 4, 'start');
	});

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

	test('a second click on the trigger closes it and leaves focus on the trigger', async ({
		page
	}) => {
		const panel = await openFilters(page);
		await button(page, 'Filters').click();
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Filters')).toBeFocused();
	});

	test('Escape closes it and returns focus to the trigger', async ({ page }) => {
		const panel = await openFilters(page);
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Filters')).toBeFocused();
		await expect(button(page, 'Filters')).toHaveAttribute('aria-expanded', 'false');
	});

	test('Tab past the last field closes it and moves focus on from the trigger', async ({
		page
	}) => {
		const panel = await openFilters(page);
		for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
		await expect(panel.getByRole('button', { name: 'Apply' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Details of run 4812')).toBeFocused();
	});

	test('a press outside closes it, and focus goes where the press put it', async ({ page }) => {
		let panel = await openFilters(page);
		await page.getByRole('heading', { name: 'Popover', level: 1 }).click();
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Filters')).not.toBeFocused();

		panel = await openFilters(page);
		const details = await openPanel(page, 'Details of run 4812', 'Run 4812');
		await expect(panel).toHaveCount(0);
		await expect(details).toBeFocused();
	});

	test('focus moved outside by script closes it, and focus stays there', async ({ page }) => {
		const panel = await openFilters(page);
		await button(page, 'Rename web-01').focus();
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Rename web-01')).toBeFocused();
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

	test('Apply filters the list, closes it, and returns focus to the trigger', async ({ page }) => {
		const panel = await openFilters(page);
		await panel.getByRole('checkbox', { name: 'Stopped' }).click();
		await panel.getByRole('button', { name: 'Apply' }).click();
		await expect(panel).toHaveCount(0);
		await expect(page.getByRole('status')).toHaveText('4 of 6 hosts');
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

	test('a Select inside keeps it open, and Escape closes the list before the panel', async ({
		page
	}) => {
		const panel = await openFilters(page);
		const region = panel.getByRole('combobox', { name: 'Region' });
		await region.click();
		const list = page.getByRole('listbox');
		await expect(list).toBeVisible();
		await list.getByRole('option', { name: 'eu-west' }).click();
		await expect(list).toHaveCount(0);
		await expect(panel).toBeVisible();
		await expect(region).toHaveText(/eu-west/);

		await region.click();
		await expect(list).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(list).toHaveCount(0);
		await expect(panel).toBeVisible();
		await expect(region).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Filters')).toBeFocused();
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

	test('closing plays out with the content still in the page, then removes it', async ({
		page
	}) => {
		await openFilters(page);
		await waitForStillPage(page);
		await page.keyboard.press('Escape');
		const closing = await page.evaluate(() =>
			[...document.querySelectorAll('[data-slot="popover-content"]')].map((el) =>
				el.getAttribute('data-state')
			)
		);
		expect(closing).toEqual(['closed']);
		await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
	});

	test('under reduced motion it opens and closes at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const panel = await openFilters(page);
		expect(await running(panel)).toBe(0);
		expect(await panel.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		await page.keyboard.press('Escape');
		const left = await page.evaluate(
			() =>
				[...document.querySelectorAll('[data-slot="popover-content"]')].filter((el) =>
					el
						.getAnimations()
						.some(
							(a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 1
						)
				).length
		);
		expect(left).toBe(0);
		await expect(panel).toHaveCount(0);
	});

	test('closing fades the panel out over several frames', { tag: '@motion' }, async ({ page }) => {
		const panel = await openFilters(page);
		await waitForStillPage(page);
		const recorded = await record(panel, shown, () => press(page, 'Escape'), 400);
		expectFadeOut(recorded.map((frame) => frame.value));
	});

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

	test(
		'while it closes, a press on it reaches the page under it',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const panel = await openFilters(page);
			await waitForStillPage(page);
			const at = center(await visibleBox(panel.getByRole('checkbox', { name: 'Stopped' })));
			await expectPressThrough(panel, at, () => press(page, 'Escape'));
		}
	);

	test('once closed, nothing in it is in the accessibility tree or reached by Tab', async ({
		page
	}) => {
		await openFilters(page);
		await page.keyboard.press('Escape');
		await waitForStillPage(page);
		const content = page.locator('[data-slot="popover-content"]');
		await expect(content.getByRole('checkbox')).toHaveCount(0);
		await expect(content.getByRole('button')).toHaveCount(0);
		// The panel renders at the end of the page, after its last tabbable element.
		await page.evaluate(() => {
			const all = document.querySelectorAll<HTMLElement>(
				'a[href], button, input, select, textarea, [tabindex]'
			);
			const last = [...all]
				.filter(
					(el) =>
						el.tabIndex >= 0 &&
						!el.matches(':disabled') &&
						!el.closest('[inert], [data-slot="popover-content"]') &&
						el.checkVisibility({ visibilityProperty: true })
				)
				.at(-1);
			if (!last) throw new Error('nothing to focus on the page');
			last.focus();
		});
		await page.keyboard.press('Tab');
		expect(
			await page.evaluate(() => !!document.activeElement?.closest('[data-slot="popover-content"]')),
			'Tab reached into the closed panel'
		).toBe(false);
	});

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
		const panel = await openPanel(page, 'Details of run 4812', 'Run 4812');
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
	test('focus starts on the autofocus field; Cancel closes and returns focus', async ({ page }) => {
		const panel = await openPanel(page, 'Rename web-01', 'Rename web-01');
		await expect(panel.getByRole('textbox', { name: 'Name' })).toBeFocused();
		await panel.getByRole('button', { name: 'Cancel' }).click();
		await expect(panel).toHaveCount(0);
		await expect(button(page, 'Rename web-01')).toBeFocused();
	});

	test('Save renames, closes, and returns focus to the trigger', async ({ page }) => {
		const panel = await openPanel(page, 'Rename web-01', 'Rename web-01');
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
				const panel = await openPanel(page, name, 'Placement');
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
		const top = button(page, 'Top');
		await bringNear(page, top, 'top', 20);
		let panel = await openPanel(page, 'Top', 'Placement');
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
		panel = await openPanel(page, 'Bottom', 'Placement');
		await waitForStillPage(page);
		expect(
			await sideWithRoom(page, await visibleBox(bottom), await visibleBox(panel), 'bottom', 4)
		).toBe('top');
		expect(await sideOf(panel)).toBe('top');
		expectPlaced(await visibleBox(panel), await visibleBox(bottom), 'top', 4);
	});

	test(
		'while the page scrolls under it, the open panel stays on its trigger in every frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = button(page, 'Filters');
			await bringNear(page, trigger, 'top', 150);
			const panel = await openPanel(page, 'Filters', 'Filter hosts');
			await waitForStillPage(page);
			expectAttached(await attachedWhileScrolling(panel, trigger));
			await expect(panel).toBeVisible();
		}
	);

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
			const panel = await openPanel(page, trigger, name);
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

	test('it renders inside the dialog, and Escape closes it before the dialog', async ({ page }) => {
		const { dialog, panel } = await openSchedule(page);
		await expect(panel.getByRole('combobox', { name: 'Repeat' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole('button', { name: 'Change' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Backup settings')).toBeFocused();
	});

	test('a press on the backdrop closes only the popover', async ({ page }) => {
		const { dialog, panel } = await openSchedule(page);
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(panel).toHaveCount(0);
		await expect(dialog).toBeVisible();
	});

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
