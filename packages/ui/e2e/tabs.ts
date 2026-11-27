import type { Locator, Page } from '@playwright/test';

export const tablist = (page: Page, name: string) =>
	page.getByRole('tablist', { name, exact: true });
export const tab = (list: Locator, name: string) => list.getByRole('tab', { name, exact: true });
/** The tab whose name starts with `label`, as a tab with a count or a dot is named. */
export const labeled = (list: Locator, label: string) =>
	list.getByRole('tab', { name: new RegExp(`^${label}\\b`) });
/** The count or the dot after the label of a tab. */
export const countMarkOf = (target: Locator, part: 'count-badge' | 'count-dot') =>
	target.locator(`[data-slot="tabs-mark"] [data-slot="${part}"]`);
export const viewportOf = (list: Locator) =>
	list.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');
