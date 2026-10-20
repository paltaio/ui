import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { axeViolations } from './axe.js';
import { allowClipboard } from './clipboard.js';
import { startFileDrag } from './file-drag.js';
import { example, open, serverRendered } from './gallery.js';
import { box, center, sameBox, visibleBox, type Point } from './geometry.js';

type Piece = string | { type: 'label'; id: string; kind: string; text: string };

const region = (page: Page) => example(page, 'Composer');
const input = (page: Page) => region(page).getByRole('textbox', { name: 'Message' });
const picker = (page: Page) => page.getByRole('listbox', { name: 'Suggestions' });
const menu = (page: Page) => page.getByRole('menu');
const sent = (page: Page) =>
	page.getByRole('region', { name: 'Sent' }).locator('[data-slot="label-text"]');
const label = (page: Page, index = 0) => input(page).locator('[data-slot="label"]').nth(index);
const ana = (page: Page) => input(page).getByRole('img', { name: 'Person @ana', exact: true });

/** The pieces of the value the gallery shows in its "Value" panel. */
async function pieces(page: Page): Promise<Piece[]> {
	return JSON.parse((await region(page).locator('pre').textContent()) ?? 'null').pieces;
}

/** The value as one line of text, each label as `[text]`. */
const shape = async (page: Page) =>
	(await pieces(page))
		.map((piece) => (typeof piece === 'string' ? piece : `[${piece.text}]`))
		.join('');

const ids = async (page: Page) =>
	(await pieces(page)).flatMap((piece) => (typeof piece === 'string' ? [] : [piece.id]));

/** Types a mention of Ana Ruiz through the suggestions. */
async function mentionAna(page: Page) {
	await page.keyboard.type('@an');
	await expect(picker(page)).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(picker(page)).toBeHidden();
	await expect(input(page)).toBeFocused();
}

const press = async (page: Page, key: string, count: number) => {
	for (let i = 0; i < count; i++) await page.keyboard.press(key);
};

/** A point just inside the end of the first match of `text` in the editable. */
const pointAfter = (field: Locator, text: string): Promise<Point> =>
	field.evaluate((el, text) => {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const index = node.textContent?.indexOf(text) ?? -1;
			if (index < 0) continue;
			const range = document.createRange();
			range.setStart(node, index + text.length - 1);
			range.setEnd(node, index + text.length);
			const rect = range.getBoundingClientRect();
			return { x: rect.right - 1, y: rect.top + rect.height / 2 };
		}
		throw new Error(`"${text}" is not in the editable`);
	}, text);

const insideMenu = (page: Page) =>
	page.evaluate(() => document.activeElement?.closest('[role="menu"]') !== null);

test.describe('keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/composer');
		await input(page).click();
	});

	test('Shift+Enter breaks the line, and Enter sends the message once', async ({ page }) => {
		await page.keyboard.type('Hello');
		await page.keyboard.press('Shift+Enter');
		await page.keyboard.type('there');
		await page.keyboard.press('Enter');
		await expect(sent(page)).toHaveCount(1);
		expect(await sent(page).innerText()).toBe('Hello\nthere');
	});

	test('ArrowLeft selects a label once past the text after it, Backspace removes it whole, and undo restores its id', async ({
		page
	}) => {
		await page.keyboard.type('ab ');
		await mentionAna(page);
		await page.keyboard.type('cd');
		await expect.poll(() => shape(page)).toBe('ab [@ana] cd');
		const [id] = await ids(page);

		await press(page, 'ArrowLeft', 3);
		await expect(label(page)).not.toHaveAttribute('data-selected');
		await page.keyboard.press('ArrowLeft');
		await expect(label(page)).toHaveAttribute('data-selected');

		await page.keyboard.press('Backspace');
		await expect.poll(() => shape(page)).toBe('ab  cd');
		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => shape(page)).toBe('ab [@ana] cd');
		expect(await ids(page)).toEqual([id]);
	});

	test('End on a line that ends in a label, then typing, puts the text after the label', async ({
		page
	}) => {
		await page.keyboard.type('ab ');
		await mentionAna(page);
		await page.keyboard.press('Backspace');
		await expect.poll(() => shape(page)).toBe('ab [@ana]');

		await page.keyboard.press('Home');
		await page.keyboard.press('End');
		await page.keyboard.type('x');
		await expect.poll(() => shape(page)).toBe('ab [@ana]x');
	});

	test('Home before a leading label, then typing, puts the text before the label', async ({
		page
	}) => {
		await mentionAna(page);
		await page.keyboard.type('cd');
		await expect.poll(() => shape(page)).toBe('[@ana] cd');

		await page.keyboard.press('Home');
		await page.keyboard.type('x');
		await expect.poll(() => shape(page)).toBe('x[@ana] cd');
	});

	test('the arrow keys reach the place between two labels from either side', async ({ page }) => {
		await mentionAna(page);
		await mentionAna(page);
		await press(page, 'ArrowLeft', 3);
		await page.keyboard.press('Backspace');
		await expect.poll(() => shape(page)).toBe('[@ana][@ana] ');

		await page.keyboard.press('End');
		await press(page, 'ArrowLeft', 3);
		await page.keyboard.type('x');
		await expect.poll(() => shape(page), 'from the right').toBe('[@ana]x[@ana] ');

		await page.keyboard.press('Backspace');
		await page.keyboard.press('Home');
		await press(page, 'ArrowRight', 2);
		await page.keyboard.type('y');
		await expect.poll(() => shape(page), 'from the left').toBe('[@ana]y[@ana] ');
	});

	test('Tab commits the active option and keeps focus in the editable', async ({ page }) => {
		await page.keyboard.type('@an');
		await expect(picker(page)).toBeVisible();
		await page.keyboard.press('Tab');
		await expect.poll(() => shape(page)).toBe('[@ana] ');
		await expect(input(page)).toBeFocused();
	});

	test('Escape closes the suggestions and keeps the text; typing on does not reopen them, a new trigger does', async ({
		page
	}) => {
		await page.keyboard.type('@an');
		await expect(picker(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(picker(page)).toBeHidden();
		await expect.poll(() => shape(page)).toBe('@an');

		await page.keyboard.type('a');
		await expect.poll(() => shape(page)).toBe('@ana');
		await frames(page, 2);
		await expect(picker(page)).toBeHidden();

		await page.keyboard.type(' @an');
		await expect(picker(page)).toBeVisible();
	});

	test('the suggestions open against the query text', async ({ page }) => {
		await page.keyboard.type('Hello @an');
		await expect(picker(page)).toBeVisible();
		const query = await visibleBox(input(page).locator('[data-slot="composer-query"]'));
		const list = await visibleBox(picker(page));
		const side = await picker(page).getAttribute('data-side');
		const gap =
			side === 'top' ? query.y - (list.y + list.height) : list.y - (query.y + query.height);
		expect(side === 'top' || side === 'bottom', `data-side is ${side}`).toBe(true);
		expect(gap).toBeGreaterThanOrEqual(-0.5);
		expect(gap).toBeLessThanOrEqual(8);
	});

	test('Shift+F10 opens the menu of a selected label, and Escape returns to the editable with the label selected', async ({
		page
	}) => {
		await mentionAna(page);
		await press(page, 'ArrowLeft', 2);
		await expect(label(page)).toHaveAttribute('data-selected');

		await page.keyboard.press('Shift+F10');
		await expect(menu(page)).toBeVisible();
		await expect(menu(page).getByRole('menuitem').first()).toBeFocused();

		await page.keyboard.press('Escape');
		await expect(menu(page)).toBeHidden();
		await expect(input(page)).toBeFocused();
		await expect(label(page)).toHaveAttribute('data-selected');
	});

	test('Shift+F10 with the caret in text opens no menu', async ({ page }) => {
		await mentionAna(page);
		await page.keyboard.type('hi');
		await page.keyboard.press('Shift+F10');
		await frames(page, 2);
		await expect(menu(page)).toHaveCount(0);
	});
});

test.describe('pointer', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/composer');
		await input(page).click();
	});

	test('a click selects a label, a right click on it opens its menu, and a right click on text does not', async ({
		page
	}) => {
		await page.keyboard.type('hi ');
		await mentionAna(page);
		await page.keyboard.type('there');

		await ana(page).click();
		await expect(label(page)).toHaveAttribute('data-selected');
		await ana(page).click({ button: 'right' });
		await expect(menu(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(menu(page)).toBeHidden();

		const text = await pointAfter(input(page), 'there');
		await page.mouse.click(text.x, text.y, { button: 'right' });
		await frames(page, 2);
		await expect(menu(page)).toHaveCount(0);
	});

	test('the "more" button opens the menu, and Remove removes the label and returns focus to the editable', async ({
		page
	}) => {
		await mentionAna(page);
		await region(page).getByRole('button', { name: 'Actions for @ana', exact: true }).click();
		await expect(menu(page)).toBeVisible();
		expect(await insideMenu(page)).toBe(true);

		await menu(page).getByRole('menuitem', { name: 'Remove' }).click();
		await expect(input(page).locator('[data-slot="label"]')).toHaveCount(0);
		await expect.poll(() => ids(page)).toEqual([]);
		await expect(input(page)).toBeFocused();
	});

	test('a label dragged between two words moves there with its id, and undo moves it back', async ({
		page
	}) => {
		await page.keyboard.type('one two ');
		await mentionAna(page);
		await expect.poll(() => shape(page)).toBe('one two [@ana] ');
		const [id] = await ids(page);

		const from = center(await visibleBox(ana(page)));
		const to = await pointAfter(input(page), 'one');
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(from.x - 8, from.y, { steps: 4 });
		await page.mouse.move(to.x, to.y, { steps: 12 });
		await page.mouse.up();

		await expect.poll(() => shape(page)).toBe('one[@ana] two  ');
		expect(await ids(page)).toEqual([id]);
		await page.keyboard.press('ControlOrMeta+z');
		await expect.poll(() => shape(page)).toBe('one two [@ana] ');
		expect(await ids(page)).toEqual([id]);
	});

	test('a click on an option commits it, and focus stays in the editable', async ({ page }) => {
		await page.keyboard.type('@an');
		await picker(page).getByRole('option', { name: 'Ana Ruiz' }).click();
		await expect.poll(() => shape(page)).toBe('[@ana] ');
		await expect(input(page)).toBeFocused();
	});

	test('a click on Send sends, and focus stays in the editable', async ({ page }) => {
		await page.keyboard.type('Hi');
		await region(page).getByRole('button', { name: 'Send', exact: true }).click();
		await expect(sent(page)).toHaveCount(1);
		await expect(sent(page)).toHaveText('Hi');
		await expect(input(page)).toBeFocused();
	});
});

test('cut and paste moves a label with its id; copy and paste adds one with a new id', async ({
	page,
	context,
	browserName
}) => {
	await allowClipboard(context, browserName);
	await open(page, '/composer');
	await input(page).click();
	await page.keyboard.type('ab ');
	await mentionAna(page);
	await page.keyboard.type('cd');
	await expect.poll(() => shape(page)).toBe('ab [@ana] cd');
	const [id] = await ids(page);

	await page.keyboard.press('Home');
	await press(page, 'Shift+ArrowRight', 5);
	await page.keyboard.press('ControlOrMeta+x');
	await expect.poll(() => shape(page)).toBe('cd');
	await page.keyboard.press('End');
	await page.keyboard.press('ControlOrMeta+v');
	await expect.poll(() => shape(page)).toBe('cdab [@ana] ');
	expect(await ids(page)).toEqual([id]);

	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('ControlOrMeta+c');
	await page.keyboard.press('End');
	await page.keyboard.press('ControlOrMeta+v');
	await expect.poll(() => shape(page)).toBe('cdab [@ana] cdab [@ana] ');
	const [kept, copy] = await ids(page);
	expect(kept).toBe(id);
	expect(copy).not.toBe(id);
});

test.describe('files, dragged for real', () => {
	test.skip(
		({ browserName }) => browserName === 'webkit',
		'a drag in WebKit under Playwright carries none of the files its source adds'
	);

	const name = 'meeting-notes.txt';

	test.beforeEach(async ({ page }) => {
		await open(page, '/composer');
		await input(page).click();
		await page.keyboard.type('hello world');
		await expect.poll(() => shape(page)).toBe('hello world');
	});

	test('a file dropped between two words lands there', async ({ page, browserName }) => {
		const drag = await startFileDrag(page, browserName, name, 'Agenda for Monday');
		await drag.to(await pointAfter(input(page), 'hello'));
		await drag.drop();
		await expect.poll(() => shape(page)).toBe(`hello[${name}] world`);
	});

	test('a file dropped on the toolbar lands at the caret', async ({ page, browserName }) => {
		await page.keyboard.press('Home');
		await press(page, 'ArrowRight', 5);
		const drag = await startFileDrag(page, browserName, name, 'Agenda for Monday');
		await drag.to(
			center(await visibleBox(region(page).getByRole('button', { name: 'Attach files' })))
		);
		await drag.drop();
		await expect.poll(() => shape(page)).toBe(`hello[${name}] world`);
	});
});

test.describe('touch', { tag: '@touch' }, () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/composer');
		expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
		await input(page).scrollIntoViewIfNeeded();
		await input(page).tap();
	});

	test('Enter breaks the line, and a tap on Send sends with the editable still focused', async ({
		page
	}) => {
		await expect(input(page)).toHaveAttribute('enterkeyhint', 'enter');
		await page.keyboard.type('Hi');
		await page.keyboard.press('Enter');
		await page.keyboard.type('there');
		await expect.poll(() => shape(page)).toBe('Hi\nthere');
		await expect(sent(page)).toHaveCount(0);

		await region(page).getByRole('button', { name: 'Send', exact: true }).tap();
		await expect(sent(page)).toHaveCount(1);
		expect(await sent(page).innerText()).toBe('Hi\nthere');
		await expect(input(page)).toBeFocused();
	});

	test('Mod+Enter sends', async ({ page }) => {
		await page.keyboard.type('Hi');
		await page.keyboard.press('ControlOrMeta+Enter');
		await expect(sent(page)).toHaveCount(1);
		await expect(sent(page)).toHaveText('Hi');
	});

	test('a tap on an option commits it, on a label selects it, and on its "more" button opens the menu', async ({
		page
	}) => {
		await page.keyboard.type('@an');
		await picker(page).getByRole('option', { name: 'Ana Ruiz' }).tap();
		await expect.poll(() => shape(page)).toBe('[@ana] ');
		await expect(input(page)).toBeFocused();

		await ana(page).tap();
		await expect(label(page)).toHaveAttribute('data-selected');
		await region(page).getByRole('button', { name: 'Actions for @ana', exact: true }).tap();
		await expect(menu(page)).toBeVisible();
	});
});

test.describe('accessibility', () => {
	const titles = [
		'Composer',
		'Labels',
		'Read-only',
		'Commands',
		'Long value',
		'Disabled',
		'Right to left'
	];

	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, with the suggestions open and a label selected`, async ({
			page
		}) => {
			await open(page, '/composer');
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			for (const title of titles) {
				expect(await axeViolations(page, example(page, title)), title).toEqual([]);
			}

			await input(page).click();
			await page.keyboard.type('@an');
			await expect(picker(page)).toBeVisible();
			expect(await axeViolations(page, region(page)), 'suggestions open').toEqual([]);
			expect(await axeViolations(page, picker(page)), 'the suggestions').toEqual([]);

			await page.keyboard.press('Enter');
			await press(page, 'ArrowLeft', 2);
			await expect(label(page)).toHaveAttribute('data-selected');
			expect(await axeViolations(page, region(page)), 'a label selected').toEqual([]);
		});
	}
});

test('the server renders the value in a box of its hydrated size, and the status region', async ({
	page
}) => {
	const release = await serverRendered(page, '/composer');
	const long = example(page, 'Long value').locator('[data-slot="composer-input"]');
	await expect(long.locator('[data-slot="label-text"]')).toHaveCount(1);
	await expect(region(page).locator('[data-slot="composer-status"]')).toHaveCount(1);
	const before = await box(long);

	release();
	await expect(
		long.locator('[data-slot="composer-editable"][contenteditable="true"]')
	).toBeVisible();
	const after = await box(long);
	expect(sameBox(before, after), `${JSON.stringify(before)} then ${JSON.stringify(after)}`).toBe(
		true
	);
});
