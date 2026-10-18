import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe.js';
import { example, open } from './gallery.js';
import { visibleBox } from './geometry.js';

const titles = ['Streaming', 'From history', 'Custom label', 'Manual', 'In a transcript'];

/** Examples with a "Start" button that streams a thought. */
const streamed = ['Streaming', 'Manual', 'In a transcript'];

/** The parts of an example that streams a thought on "Start". */
function stream(page: Page, title = 'Streaming') {
	const region = example(page, title);
	return {
		region,
		start: region.getByRole('button', { name: 'Start', exact: true }),
		thinking: region.getByRole('button', { name: 'Thinking', exact: true }),
		thought: region.getByRole('button', { name: /^Thought for \d+ seconds?$/ }),
		link: region.getByRole('link', { name: 'the migration guide', exact: true })
	};
}

/** A stream of about 2 s, with room for a loaded machine. */
const ended = { timeout: 10_000 };

test.describe('accessibility', () => {
	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, while streaming and after, open and closed`, async ({
			page
		}) => {
			await open(page, '/reasoning');
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			const expectNoViolations = async (state: string, which = titles) => {
				for (const title of which) {
					expect(await axeViolations(page, example(page, title)), `${title}, ${state}`).toEqual([]);
				}
			};
			await expectNoViolations('as loaded');

			for (const title of streamed) await stream(page, title).start.click();
			for (const title of streamed) await expect(stream(page, title).thinking).toBeVisible();
			await expectNoViolations('streaming', streamed);

			for (const title of streamed) await expect(stream(page, title).thought).toBeVisible(ended);
			const closed = page.locator('[data-slot="reasoning-trigger"][aria-expanded="false"]');
			await expectNoViolations('done, closed');
			for (let left = await closed.count(); left > 0; left = await closed.count()) {
				await closed.first().click();
			}
			await expectNoViolations('done, open');
		});
	}
});

test.describe('pointer', () => {
	test('a click while it streams keeps it closed after the stream ends, and a click then opens it', async ({
		page
	}) => {
		await open(page, '/reasoning');
		const s = stream(page);
		await s.start.click();
		await expect(s.thinking).toHaveAttribute('aria-expanded', 'true');

		await s.thinking.click();
		await expect(s.thinking, 'closed while it streams').toHaveAttribute('aria-expanded', 'false');

		await expect(s.thought).toBeVisible(ended);
		await expect(s.thought, 'closed after the stream').toHaveAttribute('aria-expanded', 'false');
		await s.thought.click();
		await expect(s.thought).toHaveAttribute('aria-expanded', 'true');
		await expect(s.link).toBeVisible();
	});
});

test.describe('keyboard', () => {
	test('Tab moves from the trigger to a link in the streaming content, which keeps focus when the stream ends', async ({
		page
	}) => {
		await open(page, '/reasoning');
		const s = stream(page);
		await s.start.focus();
		await page.keyboard.press('Enter');
		await expect(s.link).toBeVisible();

		await s.thinking.focus();
		await page.keyboard.press('Tab');
		await expect(s.link).toBeFocused();
		await expect(s.thinking, 'focus reached the link while it streams').toBeVisible();

		await expect(s.thought).toBeVisible(ended);
		await expect(s.thought).toHaveAttribute('aria-expanded', 'true');
		await expect(s.link).toBeFocused();
	});
});

test.describe('on a touch screen', () => {
	test.use({
		hasTouch: true,
		// Firefox has no mobile emulation.
		isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
		viewport: { width: 390, height: 844 }
	});

	const coarse = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);
	const firstTrigger = (page: Page) =>
		example(page, 'From history').locator('[data-slot="reasoning-trigger"]').first();

	test.beforeEach(async ({ page }) => {
		await open(page, '/reasoning');
		const touch = await page.evaluate(
			() => matchMedia('(hover: none)').matches || matchMedia('(any-pointer: coarse)').matches
		);
		test.skip(!touch, 'the engine matches neither (hover: none) nor (any-pointer: coarse) here');
	});

	test('a tap on the trigger toggles it', async ({ page }) => {
		const trigger = firstTrigger(page);
		await trigger.scrollIntoViewIfNeeded();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');

		await trigger.tap();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await trigger.tap();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	test('the trigger takes taps in an area at least 44 px tall', async ({ page }) => {
		test.skip(!(await coarse(page)), 'the primary pointer is not coarse here');
		const trigger = firstTrigger(page);
		await trigger.scrollIntoViewIfNeeded();
		const box = await visibleBox(trigger);
		const x = box.x + box.width / 2;

		// The run of points, half a pixel apart down the trigger's middle, where a tap lands on this
		// trigger and not on the next one.
		const [top, bottom] = await trigger.evaluate(
			(el, [x, middle]) => {
				const hits = (y: number) =>
					document.elementFromPoint(x, y)?.closest('[data-slot="reasoning-trigger"]') === el;
				let top = middle;
				while (hits(top - 0.5)) top -= 0.5;
				let bottom = middle;
				while (hits(bottom + 0.5)) bottom += 0.5;
				return [top, bottom];
			},
			[x, box.y + box.height / 2] as const
		);
		expect(
			bottom - top,
			`taps land from ${top - box.y} to ${bottom - box.y} px`
		).toBeGreaterThanOrEqual(43.5);

		const edge = bottom - (box.y + box.height) > box.y - top ? bottom - 1 : top + 1;
		await page.touchscreen.tap(x, edge);
		await expect(trigger, 'a tap at the edge of the area').toHaveAttribute('aria-expanded', 'true');
	});
});
