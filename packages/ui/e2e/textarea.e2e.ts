import { expect, test, type Locator, type Page } from '@playwright/test';
import { open } from './gallery.js';

const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const height = (el: Locator) => el.evaluate((node) => node.getBoundingClientRect().height);
const scrolls = (el: Locator) => el.evaluate((node) => node.scrollHeight > node.clientHeight + 1);
const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');
const sizing = (page: Page) => page.evaluate(() => CSS.supports('field-sizing', 'content'));
const lineHeight = (el: Locator) =>
	el.evaluate((node) => parseFloat(getComputedStyle(node).lineHeight));

test.beforeEach(async ({ page }) => {
	await open(page, '/textarea');
});

test.describe('height', () => {
	test('the field grows a line at a time from rows, and shrinks when text goes', async ({
		page
	}) => {
		const notes = field(page, 'Release notes');
		const empty = await height(notes);
		if (!(await sizing(page))) {
			await notes.fill(lines(8));
			expect(await height(notes)).toBe(empty);
			expect(await scrolls(notes)).toBe(true);
			return;
		}
		const line = await lineHeight(notes);
		await notes.fill(lines(3));
		expect(await height(notes), '3 lines fit the 3 rows').toBe(empty);
		await notes.fill(lines(4));
		await expect.poll(() => height(notes)).toBeCloseTo(empty + line, 0);
		await notes.fill(lines(6));
		await expect.poll(() => height(notes)).toBeCloseTo(empty + 3 * line, 0);
		expect(await scrolls(notes), 'no scrolling without maxRows').toBe(false);
		await notes.fill(lines(1));
		await expect.poll(() => height(notes)).toBe(empty);
	});
});

test.describe('keys', () => {
	test('Enter adds a line, and Ctrl+Enter sends the note', async ({ page }) => {
		const note = field(page, 'Note');
		const list = page.getByRole('list', { name: 'Notes on deploy 4f2a1c' });
		await expect(list.getByRole('listitem')).toHaveCount(2);
		await note.click();
		await page.keyboard.type('Rolled back web-04.');
		await page.keyboard.press('Enter');
		await page.keyboard.type('Retrying tonight.');
		await expect(note).toHaveValue('Rolled back web-04.\nRetrying tonight.');
		await expect(list.getByRole('listitem')).toHaveCount(2);
		if (await sizing(page)) {
			await expect.poll(() => height(note), 'two lines').toBeGreaterThan(32);
		}

		await page.keyboard.press('Control+Enter');
		await expect(list.getByRole('listitem')).toHaveCount(3);
		await expect(list.getByRole('listitem').last()).toHaveText(
			'Rolled back web-04.\nRetrying tonight.'
		);
		await expect(note).toHaveValue('');
		await expect.poll(() => height(note), 'back to one row').toBe(32);
	});

	test('the send button submits the note', async ({ page }) => {
		const note = field(page, 'Note');
		await note.fill('Health checks green.');
		await page.getByRole('button', { name: 'Send note' }).click();
		await expect(
			page.getByRole('list', { name: 'Notes on deploy 4f2a1c' }).getByRole('listitem').last()
		).toHaveText('Health checks green.');
		await expect(note).toHaveValue('');
	});
});

test(
	'on a coarse pointer the text is 16px, and a tap focuses the field',
	{ tag: '@touch' },
	async ({ page }) => {
		const notes = field(page, 'Release notes');
		expect(await notes.evaluate((node) => getComputedStyle(node).fontSize)).toBe('16px');
		await notes.tap();
		await expect(notes).toBeFocused();
	}
);
