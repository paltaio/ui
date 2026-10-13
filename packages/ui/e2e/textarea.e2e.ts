import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectFieldRing, expectNoRing } from './controls.js';
import { open } from './gallery.js';
import { box } from './geometry.js';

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

	test('past maxRows the text scrolls inside the field', async ({ page }) => {
		const changes = field(page, 'Changes');
		const notes = field(page, 'Release notes');
		const line = await lineHeight(notes);
		const threeRows = await height(notes);
		const fiveRows = threeRows + 2 * line;
		const twoRows = threeRows - line;
		await expect(changes).toHaveValue(/Turn on health checks/);
		if (!(await sizing(page))) {
			expect(await height(changes)).toBeCloseTo(twoRows, 0);
			expect(await scrolls(changes)).toBe(true);
			return;
		}
		expect(await height(changes), '7 lines stop at 5').toBeCloseTo(fiveRows, 0);
		expect(await scrolls(changes)).toBe(true);
		await changes.fill(lines(1));
		await expect.poll(() => height(changes), 'back to 2 rows').toBeCloseTo(twoRows, 0);
	});

	test('one row is as tall as a medium Button, and the composer grows to 6 lines', async ({
		page
	}) => {
		const note = field(page, 'Note');
		const send = page.getByRole('button', { name: 'Send note' });
		expect(await height(note)).toBe(32);
		expect(await height(send)).toBe(32);
		if (!(await sizing(page))) return;
		const line = await lineHeight(note);
		await note.fill(lines(10));
		await expect.poll(() => height(note)).toBeCloseTo(32 + 5 * line, 0);
		expect(await scrolls(note)).toBe(true);
	});

	test('the resize handle shows only where the field cannot size itself', async ({ page }) => {
		const resize = (name: string) =>
			field(page, name).evaluate((node) => getComputedStyle(node).resize);
		const own = await sizing(page);
		expect(await resize('Release notes')).toBe(own ? 'none' : 'vertical');
		expect(await resize('Reason'), 'disabled').toBe('none');
		expect(await resize('Rollback plan'), 'read-only').toBe('none');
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

test.describe('states', () => {
	test('focus draws the field ring and moves nothing', async ({ page }) => {
		const notes = field(page, 'Release notes');
		const rest = await box(notes);
		await expectNoRing(notes);
		await notes.click();
		await expectFieldRing(page, notes, 'accent');
		expect(await box(notes)).toEqual(rest);
	});

	test('an invalid field has a danger ring and its error as description', async ({ page }) => {
		const summary = field(page, 'Summary');
		await expect(summary).toHaveAttribute('aria-invalid', 'true');
		await expect(summary).toHaveAccessibleDescription('Write a summary of at most 140 characters.');
		await summary.click();
		await expectFieldRing(page, summary, 'danger');
	});

	test('disabled takes no focus or text; read-only takes focus but no text', async ({ page }) => {
		const reason = field(page, 'Reason');
		await expect(reason).toBeDisabled();
		await reason.click({ force: true });
		await expect(reason).not.toBeFocused();
		await page.keyboard.type('x');
		await expect(reason).toHaveValue('Scheduled maintenance');

		const plan = field(page, 'Rollback plan');
		await plan.click();
		await expect(plan).toBeFocused();
		await page.keyboard.type('x');
		await expect(plan).toHaveValue('Restore the snapshot taken before the update.');
		await expect(plan).toHaveAccessibleDescription('Set by the group owner.');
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
