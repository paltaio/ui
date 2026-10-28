import { expect, test, type Locator, type Page } from '@playwright/test';
import { axeViolations } from './axe.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';

const titles = [
	'Single choice',
	'Several questions',
	'Previews',
	'From a child agent',
	'Settled',
	'Send errors',
	'Narrow',
	'Right to left'
];

/** Long enough for the gallery's send delay or the agent turn's reasoning on a loaded machine. */
const step = { timeout: 10_000 };

/** The parts of an example built on "Several questions". */
function several(page: Page, title = 'Several questions') {
	const region = example(page, title);
	const item = (prompt: string) =>
		region.locator('[data-slot="question-item"]').filter({ hasText: prompt });
	const checks = item('Which checks should run?');
	return {
		region,
		root: region.locator('[data-slot="question"]'),
		build: region.getByRole('radiogroup', {
			name: 'Which build fails?',
			exact: true
		}),
		checks,
		checkbox: (name: string) => checks.getByRole('checkbox', { name, exact: true }),
		other: checks.getByRole('textbox', { name: 'Other answer', exact: true }),
		notes: checks.getByRole('textbox', { name: /^Notes\b/ }),
		form: region.locator('[data-slot="question-form"]'),
		send: region.getByRole('button', { name: 'Send answers', exact: true }),
		again: region.getByRole('button', { name: 'Ask again', exact: true }),
		sent: region.getByText(/^Sent: \{/)
	};
}

/** Fails unless the example's "Sent" line shows exactly this payload. */
const expectSent = (region: Locator, payload: unknown) =>
	expect(region.getByText(/^Sent: \{/)).toHaveText(`Sent: ${JSON.stringify(payload)}`, step);

test.describe('pointer', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/question');
	});

	test('a click on a description checks its option, typing in Other checks Other, and the record shows it', async ({
		page
	}) => {
		const region = example(page, 'Single choice');
		const radio = (name: string) => region.getByRole('radio', { name, exact: true });

		await region.getByText('One file on disk.', { exact: true }).click();
		await expect(radio('SQLite')).toBeChecked();

		await region.getByRole('textbox', { name: 'Other answer', exact: true }).click();
		await page.keyboard.type('CockroachDB');
		await expect(radio('Other')).toBeChecked();
		await expect(radio('SQLite')).not.toBeChecked();

		await region.getByRole('button', { name: 'Send answer', exact: true }).click();
		await expectSent(region, { db: { other: 'CockroachDB' } });
		const record = region.locator('[data-slot="question-record"]');
		await expect(record.locator('dd')).toHaveText('Other: CockroachDB', step);
		await expect(region.getByRole('radio')).toHaveCount(0);
	});
});

test.describe('keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/question');
	});

	test('Enter on a radio checks for gaps and focuses the first, and Enter in Other sends', async ({
		page
	}) => {
		const q = several(page);
		await q.again.focus();
		await page.keyboard.press('Tab');
		await expect(q.build.getByRole('radio').first()).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(q.build.getByRole('radio', { name: 'Release', exact: true })).toBeChecked();

		await page.keyboard.press('Enter');
		await expect(q.checks.getByText('Pick an option or type an answer')).toBeVisible();
		await expect(q.checkbox('Lint')).toBeFocused();
		await expect(q.sent).toHaveCount(0);

		await page.keyboard.press('Space');
		await expect(q.checkbox('Lint')).toBeChecked();
		await expect(q.checks.getByText('Pick an option or type an answer')).toHaveCount(0);
		for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
		await expect(q.other).toBeFocused();
		await page.keyboard.press('Enter');
		await expectSent(q.region, {
			build: { selected: ['Release'] },
			checks: { selected: ['Lint'] }
		});
	});

	test('the arrows walk through the previews, and Tab reaches only the shown one', async ({
		page
	}) => {
		const region = example(page, 'Previews');
		const first = region.locator('[data-slot="question-item"]').first();
		const radios = first.getByRole('radio');
		const previews = first.locator('[data-slot="question-preview"]');

		await radios.first().focus();
		await page.keyboard.press('Space');
		await expect(previews.nth(0)).toBeVisible();
		await expect(previews.nth(1)).toBeHidden();

		await page.keyboard.press('ArrowDown');
		await expect(radios.nth(1)).toBeChecked();
		await expect(previews.nth(0)).toBeHidden();
		await expect(previews.nth(1)).toBeVisible();

		await page.keyboard.press('Tab');
		const inShown = await previews
			.nth(1)
			.evaluate((preview) => preview.contains(document.activeElement));
		expect(inShown, 'focus is in the shown preview').toBe(true);
		await expect(previews.nth(1).getByRole('button', { name: 'Copy' })).toBeFocused();
	});
});

test.describe('digits', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/question');
	});

	test('Tab into a radio group shows its digit hints alone, and a mouse click shows none', async ({
		page
	}) => {
		const q = several(page);
		const hints = (item: Locator) => item.locator('[data-slot="question-option-key"]');
		const build = q.region
			.locator('[data-slot="question-item"]')
			.filter({ hasText: 'Which build fails?' });

		await q.again.focus();
		await page.keyboard.press('Tab');
		await expect(q.build.getByRole('radio').first()).toBeFocused();
		await expect(hints(build)).toHaveCount(3);
		for (const hint of await hints(build).all()) await expect(hint).toBeVisible();
		await expect(hints(q.checks)).toHaveCount(5);
		for (const hint of await hints(q.checks).all()) await expect(hint).toBeHidden();

		await q.checkbox('Lint').click();
		await expect(q.checkbox('Lint')).toBeChecked();
		for (const hint of await hints(q.checks).all()) await expect(hint).toBeHidden();
	});
});

test.describe('layout', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/question');
	});

	/** The width of the send button and of the form's content box. */
	const widths = (q: ReturnType<typeof several>) =>
		q.form.evaluate((form) => {
			const send = form.querySelector('[data-slot="question-submit"]');
			if (!send) throw new Error('no send button');
			const style = getComputedStyle(form);
			const content =
				form.getBoundingClientRect().width -
				parseFloat(style.paddingLeft) -
				parseFloat(style.paddingRight) -
				parseFloat(style.borderLeftWidth) -
				parseFloat(style.borderRightWidth);
			return { send: send.getBoundingClientRect().width, content };
		});

	test('in a narrow Root the send button takes the full width, and in a wide one it does not', async ({
		page
	}) => {
		const narrow = await widths(several(page, 'Narrow'));
		expect(Math.abs(narrow.send - narrow.content), JSON.stringify(narrow)).toBeLessThanOrEqual(1);

		const wide = await widths(several(page));
		expect(wide.content, 'the wide example is past the narrow layout').toBeGreaterThan(448);
		expect(wide.send, JSON.stringify(wide)).toBeLessThan(wide.content - 8);
	});
});

test.describe('touch', { tag: '@touch' }, () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/question');
		expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
	});

	test('option rows are 44 px tall, a tap on a row checks it, Enter in Notes adds a line, and a tap on send sends', async ({
		page
	}) => {
		const q = several(page, 'Narrow');
		await q.root.scrollIntoViewIfNeeded();

		const rows = q.region.locator('[data-slot="question-option"]');
		expect(await rows.count()).toBeGreaterThan(0);
		for (const row of await rows.all()) {
			const { height } = await rect(row);
			expect(height, await row.innerText()).toBeGreaterThanOrEqual(44);
		}

		await q.region.locator('[data-slot="question-option"]', { hasText: 'Release' }).tap();
		await expect(q.build.getByRole('radio', { name: 'Release', exact: true })).toBeChecked();
		await q.checks.locator('[data-slot="question-option"]', { hasText: 'Types' }).tap();
		await expect(q.checkbox('Types')).toBeChecked();

		await q.notes.tap();
		await expect(q.notes).toHaveAttribute('enterkeyhint', 'enter');
		await page.keyboard.type('Fast');
		await page.keyboard.press('Enter');
		await page.keyboard.type('first');
		await expect(q.notes).toHaveValue('Fast\nfirst');
		await expect(q.sent).toHaveCount(0);

		await q.send.tap();
		await expectSent(q.region, {
			build: { selected: ['Release'] },
			checks: { selected: ['Types'], notes: 'Fast\nfirst' }
		});
	});
});

test.describe('in an agent turn', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message');
	});

	test('a question that arrives leaves focus on Run turn, is announced, and its answer runs the call', async ({
		page
	}) => {
		const region = example(page, 'Agent turn');
		const run = region.getByRole('button', { name: 'Run turn', exact: true });
		const status = region.locator('[data-slot="message-scroller-status"]');
		const question = region.getByRole('group', {
			name: 'Question Waiting for an answer',
			exact: true
		});

		await region.getByRole('checkbox', { name: 'Ask a question first', exact: true }).check();
		await run.focus();
		await page.keyboard.press('Enter');
		await expect(question).toBeVisible(step);
		await expect(question).toHaveAttribute('data-message', 'ask');
		await expect(run).toBeFocused();
		await expect(status).toHaveText('Assistant asked a question');

		await question.getByRole('radio', { name: 'logs/compile.log', exact: true }).focus();
		await page.keyboard.press('Space');
		await page.keyboard.press('Enter');
		const root = region.locator('[data-slot="question"]');
		await expect(root).toHaveAttribute('data-status', 'answered', step);
		await expect(root).toBeFocused();
		const call = region.locator('[data-slot="tool-call"]');
		await expect(call).toHaveAttribute('data-status', 'waiting');
		await expect(call.locator('[data-slot="tool-call-trigger"]')).toHaveAccessibleName(
			/^read_file logs\/compile\.log\b/
		);
	});
});

test.describe('accessibility', () => {
	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, pending, with errors shown and settled`, async ({
			page
		}) => {
			await open(page, '/question');
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			const expectNoViolations = async (state: string) => {
				for (const title of titles) {
					expect(await axeViolations(page, example(page, title)), `${title}, ${state}`).toEqual([]);
				}
			};
			await expectNoViolations('as loaded');

			for (const title of ['Single choice', 'Several questions', 'Narrow', 'Right to left']) {
				const region = example(page, title);
				await region.getByRole('button', { name: /^Send answers?$/ }).click();
				await expect(region.locator('[data-slot="field-error"]').first()).not.toBeEmpty();
			}
			const errors = several(page, 'Send errors');
			await errors.build.getByRole('radio', { name: 'Release', exact: true }).check();
			await errors.checkbox('Lint').check();
			await errors.send.click();
			await expect(errors.region.locator('[data-slot="question-error"]')).toHaveText(
				'Could not send the answer. Try again.',
				step
			);
			await expectNoViolations('with errors shown');

			const single = example(page, 'Single choice');
			await single.getByRole('radio', { name: 'MySQL', exact: true }).check();
			await single.getByRole('button', { name: 'Send answer', exact: true }).click();
			await expect(single.locator('[data-slot="question-record"]')).toBeVisible(step);
			await errors.region.getByRole('button', { name: 'Answer on another device' }).click();
			await expect(errors.region.locator('[data-slot="question-record"]')).toBeVisible();
			await expectNoViolations('settled');
		});
	}
});
