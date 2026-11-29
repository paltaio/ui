import { expect, type Locator, type Page } from '@playwright/test';
import { frames, waitForStillPage } from './animation.js';
import { example } from './gallery.js';
import { box } from './geometry.js';

export const panel = (page: Page, name = 'Choose a range') =>
	page.getByRole('dialog', { name, exact: true });
export const named = (scope: Locator, role: 'button' | 'combobox' | 'radio', name: string) =>
	scope.getByRole(role, { name, exact: true });

/** The trigger of a range example in the filter bar, by its title and aria-label. */
export const rangeTrigger = (page: Page, title: string, name: string) =>
	named(example(page, title), 'combobox', name);

/** The day button for `date` in `scope`. */
export const day = (scope: Locator, date: string) =>
	scope.locator(`[data-slot="calendar-day"][data-day="${date}"]`);

/** The time field labelled `name` in `scope`. */
export const timeField = (scope: Locator, name: 'From' | 'To') =>
	scope.getByRole('group', { name, exact: true });

/**
 * Types `text` into a time field from its hour; the field moves focus through its segments. On the
 * page's `en` locale, `900a` is 09:00 and `530p` is 17:30.
 */
export async function typeTime(field: Locator, text: string) {
	await field.locator('[data-segment="hour"]').click();
	await field.page().keyboard.type(text);
}

/** The panel of a compact picker while it holds the preset list. */
export const presetList = (page: Page) =>
	page.getByRole('listbox', { name: 'Presets', exact: true });

/** The open picker panel, the preset list or the dialog. */
export const pickerPanel = (page: Page) => page.locator('.palta-date-picker-content');

/**
 * Shows the custom section of an open range picker, by pointer or touch: Custom is the last option
 * when the panel holds the preset list, else a button in the presets column.
 */
export async function chooseCustom(page: Page, input: 'click' | 'tap' = 'click') {
	await expect(pickerPanel(page)).toBeVisible();
	if ((await presetList(page).count()) > 0) {
		await page.getByRole('option', { name: 'Custom', exact: true })[input]();
	} else {
		const custom = named(panel(page), 'button', 'Custom');
		await custom[input]();
		await expect(custom).toHaveAttribute('aria-pressed', 'true');
	}
	await expect(panel(page)).toBeVisible();
}

/** Opens a range picker and shows its custom section. */
export async function openCustom(page: Page, trigger: Locator) {
	await trigger.click();
	await chooseCustom(page);
	return panel(page);
}

/** Waits until nothing on the page of `el` animates. */
export async function settle(el: Locator) {
	await frames(el.page(), 2);
	await waitForStillPage(el.page());
}

/** The box of `el` once nothing on the page animates. */
export async function settledBox(el: Locator) {
	await settle(el);
	return box(el);
}
