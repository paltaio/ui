import type { Locator } from '@playwright/test';

/** The first details button of a closed row, by its name, so it stays the same button. */
export async function closedDetailsButton(table: Locator) {
	const name = await table
		.getByRole('button', { name: /^Details of / })
		.and(table.locator('[aria-expanded="false"]'))
		.first()
		.getAttribute('aria-label');
	if (!name) throw new Error('no closed row');
	return table.getByRole('button', { name, exact: true });
}
