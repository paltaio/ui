import { expect, test, type Locator, type Page } from '@playwright/test';
import { example, open } from './gallery.js';
import { center, visibleBox } from './geometry.js';

interface Sample {
	state: string;
	/** Where the first character of the text or the field sits: its left edge and the middle of its line. */
	x: number;
	y: number;
	width: number;
	height: number;
	/** The vertical middle of each button beside the field. */
	buttons: number[];
}

/**
 * Measures the field's box once, and then on every animation frame for `ms`. While editing,
 * the first character is read from the input or textarea: the start of its content box, and
 * the middle of its first line.
 */
function sample(box: Element, ms: number): Promise<Sample[]> {
	const measure = (): Sample => {
		const el = box as HTMLElement;
		const rect = el.getBoundingClientRect();
		const buttons = [...(el.parentElement?.querySelectorAll(':scope > button') ?? [])].map(
			(button) => {
				const r = button.getBoundingClientRect();
				return r.top + r.height / 2;
			}
		);
		const state = el.dataset.state ?? '';
		const field = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(
			'[data-slot="editable-text-input"]'
		);
		let x: number;
		let y: number;
		if (state === 'editing' && field) {
			const s = getComputedStyle(field);
			const r = field.getBoundingClientRect();
			const padTop = parseFloat(s.paddingTop);
			const top = r.top + parseFloat(s.borderTopWidth) + padTop;
			x = r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft) - field.scrollLeft;
			if (field instanceof HTMLTextAreaElement) {
				const line = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2;
				y = top + line / 2 - field.scrollTop;
			} else {
				y = top + (field.clientHeight - padTop - parseFloat(s.paddingBottom)) / 2;
			}
		} else {
			const preview = el.querySelector('[data-slot="editable-text-preview"]');
			const text = preview && document.createTreeWalker(preview, NodeFilter.SHOW_TEXT).nextNode();
			if (!text) throw new Error('the field shows no text');
			const range = document.createRange();
			range.setStart(text, 0);
			range.setEnd(text, 1);
			const r = range.getBoundingClientRect();
			x = r.left;
			y = r.top + r.height / 2;
		}
		return { state, x, y, width: rect.width, height: rect.height, buttons };
	};
	return new Promise((resolve) => {
		const out = [measure()];
		const end = performance.now() + ms;
		const step = () => {
			out.push(measure());
			if (performance.now() < end) requestAnimationFrame(step);
			else resolve(out);
		};
		if (ms > 0) requestAnimationFrame(step);
		else resolve(out);
	});
}

const measure = async (box: Locator) => (await box.evaluate(sample, 0))[0];

/** Long enough to cover the fade and the added line of the box. */
const transition = (box: Locator) =>
	box.evaluate((el) => {
		const time = getComputedStyle(el).getPropertyValue('--palta-editable-text-time').trim();
		const ms = time.endsWith('ms') ? parseFloat(time) : parseFloat(time) * 1000;
		return 2 * (ms || 0) + 300;
	});

/** Runs `act` while sampling the box through its transition. */
async function during(box: Locator, act: () => Promise<void>) {
	const ms = await transition(box);
	const samples = box.evaluate(sample, ms);
	await act();
	return samples;
}

const drift = (samples: Sample[], ref: Sample, key: 'x' | 'y' | 'width' | 'height') =>
	Math.max(...samples.map((s) => Math.abs(s[key] - ref[key])));

async function clickAt(page: Page, locator: Locator) {
	const { x, y } = center(await visibleBox(locator));
	await page.mouse.click(x, y);
}

async function hover(page: Page, locator: Locator) {
	const { x, y } = center(await visibleBox(locator));
	await page.mouse.move(x, y);
}

/** Moves the pointer away from the examples. */
async function rest(page: Page) {
	const { x, y } = center(await visibleBox(page.locator('h1')));
	await page.mouse.move(x, y);
}

interface Case {
	name: string;
	path: string;
	row: (page: Page) => Locator;
	trigger: (row: Locator) => Locator;
}

const cases: Case[] = [
	{
		name: 'Name',
		path: '/editable-text',
		row: (page) => example(page, 'Name').locator('.row'),
		trigger: (row) => row.getByRole('button', { name: /^(Rename session|Done renaming)$/ })
	},
	{
		name: 'Note',
		path: '/editable-text',
		row: (page) => example(page, 'Note').locator('.row'),
		trigger: (row) => row.getByRole('button', { name: /^(Edit note|Done editing note)$/ })
	},
	{
		name: 'Empty',
		path: '/editable-text',
		row: (page) => example(page, 'Empty').locator('.row'),
		trigger: (row) =>
			row.getByRole('button', { name: /^(Edit description|Done editing description)$/ })
	},
	{
		name: 'queue row',
		path: '/sortable-list',
		row: (page) => example(page, 'Message queue').locator('li').first(),
		trigger: (row) => row.getByRole('button', { name: /^(Edit "|Done editing$)/ })
	}
];

for (const c of cases) {
	test.describe(c.name, () => {
		test.beforeEach(async ({ page }) => {
			await open(page, c.path);
		});

		test(
			'text does not move in view, on hover, while editing, and after',
			{ tag: '@motion' },
			async ({ page }) => {
				const row = c.row(page);
				const box = row.locator('[data-slot="editable-text"]');
				await rest(page);
				const ref = await measure(box);
				expect(ref.state).toBe('view');

				await hover(page, box);
				const hovered = await measure(box);
				expect(Math.abs(hovered.x - ref.x), 'x on hover').toBeLessThanOrEqual(1);
				expect(Math.abs(hovered.y - ref.y), 'y on hover').toBeLessThanOrEqual(1);

				const opening = await during(box, () => clickAt(page, c.trigger(row)));
				await expect(box).toHaveAttribute('data-state', 'editing');
				const editing = [...opening, await measure(box)].filter((s) => s.state === 'editing');
				expect(editing.length).toBeGreaterThan(0);
				expect(drift(editing, ref, 'x'), 'x while editing').toBeLessThanOrEqual(1);
				expect(drift(editing, ref, 'y'), 'y while editing').toBeLessThanOrEqual(1);

				const closing = await during(box, () => clickAt(page, c.trigger(row)));
				await expect(box).toHaveAttribute('data-state', 'view');
				await rest(page);
				const after = [...closing, await measure(box)].filter((s) => s.state === 'view');
				expect(drift(after, ref, 'x'), 'x after editing').toBeLessThanOrEqual(1);
				expect(drift(after, ref, 'y'), 'y after editing').toBeLessThanOrEqual(1);
			}
		);

		test(
			'the box keeps its width in view, while editing, and after',
			{ tag: '@motion' },
			async ({ page }) => {
				const row = c.row(page);
				const box = row.locator('[data-slot="editable-text"]');
				await rest(page);
				const ref = await measure(box);

				await hover(page, box);
				expect(Math.abs((await measure(box)).width - ref.width), 'on hover').toBeLessThanOrEqual(1);

				const opening = await during(box, () => clickAt(page, c.trigger(row)));
				await expect(box).toHaveAttribute('data-state', 'editing');
				expect(
					drift([...opening, await measure(box)], ref, 'width'),
					'while editing'
				).toBeLessThanOrEqual(1);

				const closing = await during(box, () => clickAt(page, c.trigger(row)));
				await expect(box).toHaveAttribute('data-state', 'view');
				expect(
					drift([...closing, await measure(box)], ref, 'width'),
					'after editing'
				).toBeLessThanOrEqual(1);
			}
		);

		test('toggling quickly leaves the normal width and wrapping', async ({ page }) => {
			const row = c.row(page);
			const box = row.locator('[data-slot="editable-text"]');
			// Mid-window, so focusing the field while editing does not scroll the page.
			await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
			await rest(page);
			const ref = await measure(box);
			const { x, y } = center(await visibleBox(c.trigger(row)));
			for (let i = 0; i < 6; i++) await page.mouse.click(x, y);
			await expect(box).toHaveAttribute('data-state', 'view');
			await rest(page);
			await expect
				.poll(async () => Math.abs((await measure(box)).width - ref.width), 'width')
				.toBeLessThanOrEqual(1);
			await expect
				.poll(async () => Math.abs((await measure(box)).height - ref.height), 'height')
				.toBeLessThanOrEqual(1);
			await expect
				.poll(async () => Math.abs((await measure(box)).y - ref.y), 'first line')
				.toBeLessThanOrEqual(1);
		});

		test('the buttons stay on the first line', { tag: '@motion' }, async ({ page }) => {
			const row = c.row(page);
			const box = row.locator('[data-slot="editable-text"]');
			await rest(page);
			const ref = await measure(box);
			const offLine = (s: Sample) => Math.max(...s.buttons.map((b) => Math.abs(b - s.y)));
			expect(ref.buttons.length).toBeGreaterThan(0);
			expect(offLine(ref), 'in view').toBeLessThanOrEqual(1);

			const opening = await during(box, () => clickAt(page, c.trigger(row)));
			await expect(box).toHaveAttribute('data-state', 'editing');
			for (const s of [...opening, await measure(box)]) {
				expect(offLine(s), `${s.state}`).toBeLessThanOrEqual(1);
			}

			if (c.name === 'Note') {
				await page.keyboard.press('ControlOrMeta+End');
				const typing = await during(box, async () => {
					for (let i = 0; i < 3; i++) {
						await page.keyboard.press('Enter');
						await page.keyboard.type(`extra line ${i + 1}`);
					}
				});
				for (const s of [...typing, await measure(box)]) {
					expect(offLine(s), 'while typing lines').toBeLessThanOrEqual(1);
					expect(Math.abs(s.y - ref.y), 'first line while typing lines').toBeLessThanOrEqual(1);
				}
			}
		});
	});
}

test.describe('behavior', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/editable-text');
	});

	const name = (page: Page) => example(page, 'Name').locator('[data-slot="editable-text"]');
	const nameText = (page: Page) => name(page).locator('[data-slot="editable-text-preview"]');
	const nameInput = (page: Page) => page.getByRole('textbox', { name: 'Session name' });

	test(
		'an empty field opens at its normal height with its placeholder',
		{ tag: '@motion' },
		async ({ page }) => {
			const box = example(page, 'Empty').locator('[data-slot="editable-text"]');
			const viewHeight = (await measure(box)).height;
			const oneLine = (await measure(name(page))).height;
			expect(Math.abs(viewHeight - oneLine), 'in view, as tall as one line').toBeLessThanOrEqual(1);

			const opening = await during(box, () =>
				clickAt(page, page.getByRole('button', { name: 'Edit description' }))
			);
			const field = page.getByRole('textbox', { name: 'Description' });
			await expect(field).toBeFocused();
			await expect(field).toHaveValue('');
			await expect(field).toHaveAttribute('placeholder', 'Add a description');
			await expect(field).toBeVisible();
			const empty = [...opening, await measure(box)].at(-1)?.height ?? 0;

			const typing = await during(box, () => page.keyboard.type('x'));
			const filled = [...typing, await measure(box)].at(-1)?.height ?? 0;
			expect(Math.abs(empty - filled), 'empty and one character are as tall').toBeLessThanOrEqual(
				1
			);
		}
	);

	test('Enter commits a one-line field', async ({ page }) => {
		await page.getByRole('button', { name: 'Rename session' }).click();
		await expect(nameInput(page)).toBeFocused();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('Build api tier');
		await page.keyboard.press('Enter');
		await expect(name(page)).toHaveAttribute('data-state', 'view');
		await expect(nameText(page)).toHaveText('Build api tier');
	});

	test('Escape cancels', async ({ page }) => {
		await page.getByRole('button', { name: 'Rename session' }).click();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('Build api tier');
		await page.keyboard.press('Escape');
		await expect(name(page)).toHaveAttribute('data-state', 'view');
		await expect(nameText(page)).toHaveText('Deploy web tier');
	});

	test('clicking outside commits', async ({ page }) => {
		await page.getByRole('button', { name: 'Rename session' }).click();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('Build api tier');
		await page.locator('h1').click();
		await expect(name(page)).toHaveAttribute('data-state', 'view');
		await expect(nameText(page)).toHaveText('Build api tier');
	});

	test('the cancel button restores the old value', async ({ page }) => {
		await page.getByRole('button', { name: 'Rename session' }).click();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('Build api tier');
		await page.getByRole('button', { name: 'Cancel renaming' }).click();
		await expect(name(page)).toHaveAttribute('data-state', 'view');
		await expect(nameText(page)).toHaveText('Deploy web tier');
	});

	test('editOn="dblclick" opens on a double click, not a click', async ({ page }) => {
		const preview = page.getByRole('button', { name: 'Deploy web tier' });
		await preview.click();
		await expect(name(page)).toHaveAttribute('data-state', 'view');
		await preview.dblclick();
		await expect(name(page)).toHaveAttribute('data-state', 'editing');
		await expect(nameInput(page)).toBeFocused();
	});

	test('editOn="click" opens on a click', async ({ page }) => {
		await page.getByRole('button', { name: 'Add a description' }).click();
		await expect(example(page, 'Empty').locator('[data-slot="editable-text"]')).toHaveAttribute(
			'data-state',
			'editing'
		);
		await expect(page.getByRole('textbox', { name: 'Description' })).toBeFocused();
	});
});
